import type { Export, Prisma, PrismaClient, Role } from '@prisma/client';
import { UnrecoverableError, type Job } from 'bullmq';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { PrivateStorage } from '../../shared/storage/private-storage.js';
import { AnalyticsFacade } from '../analytics/analytics.facade.js';
import { generateExportFile, exportFileExtension } from './export-file.generator.js';
import { ExportDatasetProvider } from './export-dataset.provider.js';
import { ExportsRepository } from './exports.repository.js';
import type { FrozenExportParameters } from './exports.types.js';
import type { JobProcessor } from '../../worker/processors.js';

const ERROR_MESSAGE_LIMIT = 500;
const EXPORT_ROLES: ReadonlySet<string> = new Set(['OWNER', 'ADMIN', 'EVENT_MANAGER', 'ANALYST']);

export interface ExportJobData {
  exportId: string;
  organizationId: string;
}

export interface ExportsProcessorDependencies {
  client: PrismaClient;
  storage: PrivateStorage;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
  maxCompareEvents: number;
}

class ExportFatalError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ExportFatalError';
  }
}

function isExportJobData(value: unknown): value is ExportJobData {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const data = value as Record<string, unknown>;

  return typeof data.exportId === 'string' && typeof data.organizationId === 'string';
}

function isFinalAttempt(job: Job): boolean {
  const attempts = job.opts.attempts ?? 1;
  return job.attemptsMade + 1 >= attempts;
}

function parseFrozenParameters(value: Prisma.JsonValue): FrozenExportParameters {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ExportFatalError('EXPORT_PARAMETERS_INVALID', 'The export parameters are invalid.');
  }

  const source = value as Record<string, unknown>;
  const role = source.requestedByRole;

  if (typeof role !== 'string' || !EXPORT_ROLES.has(role)) {
    throw new ExportFatalError(
      'EXPORT_PARAMETERS_INVALID',
      'The export requester role is invalid.',
    );
  }

  if (typeof source.membershipId !== 'string') {
    throw new ExportFatalError('EXPORT_PARAMETERS_INVALID', 'The export membership is invalid.');
  }

  const parameters: FrozenExportParameters = {
    requestedByRole: role as Role,
    membershipId: source.membershipId,
  };

  if (Array.isArray(source.eventIds)) {
    parameters.eventIds = source.eventIds.filter((id): id is string => typeof id === 'string');
  }

  if (typeof source.eventType === 'string') {
    parameters.eventType = source.eventType as FrozenExportParameters['eventType'];
  }

  if (typeof source.mode === 'string') {
    parameters.mode = source.mode as FrozenExportParameters['mode'];
  }

  if (Array.isArray(source.eventStatuses)) {
    parameters.eventStatuses = source.eventStatuses.filter(
      (status): status is NonNullable<FrozenExportParameters['eventStatuses']>[number] =>
        typeof status === 'string',
    );
  }

  if (typeof source.from === 'string') {
    parameters.from = source.from;
  }

  if (typeof source.to === 'string') {
    parameters.to = source.to;
  }

  if (typeof source.geoLevel === 'string') {
    parameters.geoLevel = source.geoLevel as FrozenExportParameters['geoLevel'];
  }

  if ((parameters.from === undefined) !== (parameters.to === undefined)) {
    throw new ExportFatalError('EXPORT_PARAMETERS_INVALID', 'The export period is incomplete.');
  }

  return parameters;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function createExportProcessor(deps: ExportsProcessorDependencies): JobProcessor {
  const repository = new ExportsRepository(deps.client);
  const facade = new AnalyticsFacade({
    client: deps.client,
    clock: deps.clock,
    maxCompareEvents: deps.maxCompareEvents,
  });
  const provider = new ExportDatasetProvider(facade);

  async function markFailed(
    organizationId: string,
    exportId: string,
    error: unknown,
  ): Promise<void> {
    const message =
      error instanceof ExportFatalError ? error.message : 'The export could not be generated.';

    await recordAuditBestEffort(deps.audit, deps.logger, {
      organizationId,
      actorUserId: null,
      category: 'SENSITIVE_DATA',
      actionType: 'EXPORT_FAILED',
      resourceType: 'export',
      resourceId: exportId,
      result: 'FAILURE',
      metadata: {
        errorCode: error instanceof ExportFatalError ? error.code : 'EXPORT_FAILED',
      },
    });

    await repository
      .update(organizationId, exportId, {
        status: 'FAILED',
        errorMessage: message.slice(0, ERROR_MESSAGE_LIMIT),
      })
      .catch(() => undefined);
  }

  async function processRecord(record: Export): Promise<void> {
    const organization = await repository.findOrganization(record.organizationId);

    if (organization === null) {
      throw new ExportFatalError(
        'EXPORT_ORGANIZATION_MISSING',
        'The organization no longer exists.',
      );
    }

    const parameters = parseFrozenParameters(record.parameters);
    const generatedAt = deps.clock.now();
    const dataset = await provider.build({
      organizationId: record.organizationId,
      organizationName: organization.name,
      role: parameters.requestedByRole,
      membershipId: parameters.membershipId,
      reportType: record.reportType,
      parameters,
      generatedAt,
    });
    const file = await generateExportFile(dataset, record.format);
    const storageKey = `exports/${record.organizationId}/${record.id}.${exportFileExtension(record.format)}`;

    // The object must exist before the status advertises it; the reverse order
    // would expose a COMPLETED export whose file cannot be downloaded.
    await deps.storage.put(storageKey, file.buffer);

    const expiresAt = record.expiresAt ?? addDays(generatedAt, organization.exportRetentionDays);

    await repository.update(record.organizationId, record.id, {
      status: 'COMPLETED',
      storageKey,
      fileSizeBytes: BigInt(file.buffer.length),
      generatedAt,
      expiresAt,
      errorMessage: null,
    });

    await recordAuditBestEffort(deps.audit, deps.logger, {
      organizationId: record.organizationId,
      actorUserId: null,
      category: 'SENSITIVE_DATA',
      actionType: 'EXPORT_GENERATED',
      resourceType: 'export',
      resourceId: record.id,
      result: 'SUCCESS',
      metadata: {
        reportType: record.reportType,
        format: record.format,
        pseudonymized: record.pseudonymized,
        fileSizeBytes: file.buffer.length,
        sectionCount: dataset.sections.length,
      },
    });

    deps.logger.info(
      {
        exportId: record.id,
        organizationId: record.organizationId,
        format: record.format,
        fileSizeBytes: file.buffer.length,
      },
      'Export generated',
    );
  }

  return async (job: Job): Promise<void> => {
    if (!isExportJobData(job.data)) {
      throw new UnrecoverableError('The export job payload is invalid.');
    }

    const { exportId, organizationId } = job.data;
    const record = await repository.findById(organizationId, exportId);

    if (record === null) {
      deps.logger.warn({ exportId, organizationId }, 'Export job references an unknown export');
      return;
    }

    if (
      record.status === 'COMPLETED' ||
      record.status === 'FAILED' ||
      record.status === 'EXPIRED'
    ) {
      deps.logger.info(
        { exportId, organizationId, status: record.status },
        'Export job skipped because the export is already terminal',
      );
      return;
    }

    const claimed = await repository.claimForProcessing(organizationId, exportId);

    if (!claimed) {
      deps.logger.warn({ exportId, organizationId }, 'Export could not be claimed for processing');
      return;
    }

    try {
      await processRecord({ ...record, status: 'PROCESSING' });
    } catch (error) {
      deps.logger.error(
        {
          exportId,
          organizationId,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts ?? 1,
          errorCode: error instanceof ExportFatalError ? error.code : 'EXPORT_FAILED',
        },
        'Export generation failed',
      );

      const fatal = error instanceof ExportFatalError;

      if (fatal || isFinalAttempt(job)) {
        await markFailed(organizationId, exportId, error);
      }

      if (fatal) {
        throw new UnrecoverableError(error.message);
      }

      throw error;
    }
  };
}
