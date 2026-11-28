import type { Export, Prisma } from '@prisma/client';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import { forbiddenError } from '../../shared/http/authorization.js';
import { cursorInvalidError, decodeCursor, encodeCursor } from '../../shared/http/cursor.js';
import type { RequestMetadata } from '../../shared/http/request-context.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { PrivateStorage } from '../../shared/storage/private-storage.js';
import { StorageObjectNotFoundError } from '../../shared/storage/private-storage.js';
import { buildSignedQuery, verifySignedUrlToken } from '../../shared/storage/signed-url.js';
import type { ActorContext } from '../../shared/types/actor-context.js';
import type { AnalyticsFacade } from '../analytics/analytics.facade.js';
import type { AnalyticsRequest } from '../analytics/analytics.types.js';
import type { Page } from '../events/events.service.js';
import {
  exportExpiredError,
  exportFailedError,
  exportFileMissingError,
  exportIdempotencyConflictError,
  exportLinkInvalidError,
  exportNotFoundError,
  exportNotReadyError,
  exportQueueUnavailableError,
} from './exports.errors.js';
import type { ExportsRepository } from './exports.repository.js';
import type { CreateExportBody, ExportListQuery, ExportSignedQuery } from './exports.schemas.js';
import { toExportView, type ExportView, type FrozenExportParameters } from './exports.types.js';
import { exportContentType, exportFileExtension } from './export-file.generator.js';

const DOWNLOAD_RESOURCE = 'exports';
const OWN_EXPORT_ROLES = new Set(['EVENT_MANAGER', 'ANALYST']);
const PSEUDONYMIZED_ROLES = new Set(['EVENT_MANAGER', 'ANALYST']);

export interface ExportsServiceOptions {
  repository: ExportsRepository;
  storage: PrivateStorage;
  facade: AnalyticsFacade;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
  enqueueExport: (exportId: string, organizationId: string) => Promise<void>;
}

export interface CreateExportResult {
  created: boolean;
  export: ExportView;
}

export class ExportsService {
  constructor(private readonly options: ExportsServiceOptions) {}

  async create(
    actor: ActorContext,
    body: CreateExportBody,
    idempotencyKey: string | undefined,
    metadata: RequestMetadata,
  ): Promise<CreateExportResult> {
    this.assertExportRole(actor.role);

    if (idempotencyKey !== undefined) {
      const existing = await this.options.repository.findByIdempotencyKey(
        actor.organizationId,
        actor.userId,
        idempotencyKey,
      );

      if (existing !== null) {
        if (existing.reportType !== body.reportType || existing.format !== body.format) {
          throw exportIdempotencyConflictError();
        }

        return { created: false, export: toExportView(existing) };
      }
    }

    const request = toAnalyticsRequest(body.parameters);
    // Reuses the analytics scope resolver so event existence, status policy and
    // EVENT_MANAGER assignment are enforced exactly as for live dashboards.
    const scope = await this.options.facade.resolveScope(
      {
        organizationId: actor.organizationId,
        membershipId: actor.membershipId,
        role: actor.role,
      },
      request,
    );
    const pseudonymized = PSEUDONYMIZED_ROLES.has(actor.role);
    const parameters = freezeParameters(
      body,
      scope.eventIds,
      actor.role,
      actor.membershipId,
      idempotencyKey,
    );
    const created = await this.options.repository.create({
      organizationId: actor.organizationId,
      requestedByUserId: actor.userId,
      reportType: body.reportType,
      format: body.format,
      parameters: parameters as unknown as Prisma.InputJsonValue,
      pseudonymized,
    });

    try {
      await this.options.enqueueExport(created.id, created.organizationId);
    } catch (error) {
      await this.options.repository.delete(actor.organizationId, created.id).catch(() => undefined);
      await this.audit(actor, metadata, 'EXPORT_REQUEST_FAILED', created.id, 'FAILURE', {
        reportType: created.reportType,
        format: created.format,
      });
      this.options.logger.error(
        { exportId: created.id, organizationId: actor.organizationId },
        'Failed to enqueue export job',
      );
      void error;
      throw exportQueueUnavailableError();
    }

    await this.audit(actor, metadata, 'EXPORT_REQUESTED', created.id, 'SUCCESS', {
      reportType: created.reportType,
      format: created.format,
      eventCount: scope.eventIds.length,
      pseudonymized,
    });

    return { created: true, export: toExportView(created) };
  }

  async list(actor: ActorContext, query: ExportListQuery): Promise<Page<ExportView>> {
    this.assertExportRole(actor.role);

    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);

    if (cursor !== null && Number.isNaN(new Date(cursor.value).getTime())) {
      throw cursorInvalidError();
    }

    const rows = await this.options.repository.list(actor.organizationId, {
      filters: {
        reportType: query.reportType,
        status: query.status,
        requestedByUserId: OWN_EXPORT_ROLES.has(actor.role) ? actor.userId : undefined,
      },
      limit: query.limit,
      cursor: cursor === null ? null : { value: new Date(cursor.value), id: cursor.id },
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page.at(-1);

    return {
      items: page.map(toExportView),
      nextCursor:
        hasMore && last !== undefined ? encodeCursor(last.createdAt.toISOString(), last.id) : null,
    };
  }

  async get(actor: ActorContext, exportId: string): Promise<ExportView> {
    this.assertExportRole(actor.role);

    return toExportView(await this.getScoped(actor, exportId));
  }

  async getDownloadLocation(
    actor: ActorContext,
    exportId: string,
    metadata: RequestMetadata,
  ): Promise<string> {
    this.assertExportRole(actor.role);

    const record = await this.getScoped(actor, exportId);

    this.assertDownloadable(record);

    await this.audit(actor, metadata, 'EXPORT_DOWNLOAD_LINK_ISSUED', record.id, 'SUCCESS', {
      reportType: record.reportType,
      format: record.format,
    });

    return `/api/v1/exports/${record.id}/content?${buildSignedQuery(
      DOWNLOAD_RESOURCE,
      record.id,
      this.options.clock.now(),
    )}`;
  }

  async readContent(
    exportId: string,
    query: ExportSignedQuery,
    now: Date = this.options.clock.now(),
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const valid = verifySignedUrlToken(
      { resource: DOWNLOAD_RESOURCE, id: exportId, expiresAt: query.expires },
      query.signature,
      now,
    );

    if (!valid) {
      throw exportLinkInvalidError();
    }

    const record = await this.options.repository.findByIdUnscoped(exportId);

    if (record === null) {
      throw exportNotFoundError();
    }

    if (
      record.status === 'EXPIRED' ||
      (record.expiresAt !== null && record.expiresAt.getTime() <= now.getTime())
    ) {
      throw exportExpiredError();
    }

    if (record.status === 'FAILED') {
      throw exportFailedError();
    }

    if (record.status !== 'COMPLETED') {
      throw exportNotReadyError();
    }

    if (record.storageKey === null) {
      throw exportFileMissingError();
    }

    let buffer: Buffer;

    try {
      buffer = await this.options.storage.getBuffer(record.storageKey);
    } catch (error) {
      if (error instanceof StorageObjectNotFoundError) {
        throw exportFileMissingError();
      }

      throw error;
    }

    await this.options.repository
      .update(record.organizationId, record.id, { downloadedAt: now })
      .catch(() => undefined);
    await recordAuditBestEffort(this.options.audit, this.options.logger, {
      organizationId: record.organizationId,
      actorUserId: null,
      category: 'SENSITIVE_DATA',
      actionType: 'EXPORT_DOWNLOADED',
      resourceType: 'export',
      resourceId: record.id,
      result: 'SUCCESS',
      metadata: { reportType: record.reportType, format: record.format },
    });

    return {
      buffer,
      contentType: exportContentType(record.format),
      filename: `export-${record.id}.${exportFileExtension(record.format)}`,
    };
  }

  private assertExportRole(role: ActorContext['role']): void {
    if (role === 'VIEWER') {
      throw forbiddenError();
    }
  }

  private async getScoped(actor: ActorContext, exportId: string): Promise<Export> {
    const record = await this.options.repository.findById(actor.organizationId, exportId);

    if (record === null) {
      throw exportNotFoundError();
    }

    if (OWN_EXPORT_ROLES.has(actor.role) && record.requestedByUserId !== actor.userId) {
      throw exportNotFoundError();
    }

    return record;
  }

  private assertDownloadable(record: Export): void {
    const now = this.options.clock.now();

    if (
      record.status === 'EXPIRED' ||
      (record.expiresAt !== null && record.expiresAt.getTime() <= now.getTime())
    ) {
      throw exportExpiredError();
    }

    if (record.status === 'FAILED') {
      throw exportFailedError();
    }

    if (record.status !== 'COMPLETED') {
      throw exportNotReadyError();
    }

    if (record.storageKey === null) {
      throw exportFileMissingError();
    }
  }

  private async audit(
    actor: ActorContext,
    metadata: RequestMetadata,
    actionType: string,
    resourceId: string,
    result: 'SUCCESS' | 'FAILURE',
    extra: Record<string, unknown>,
  ): Promise<void> {
    await recordAuditBestEffort(this.options.audit, this.options.logger, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      category: 'SENSITIVE_DATA',
      actionType,
      resourceType: 'export',
      resourceId,
      result,
      metadata: extra,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
    });
  }
}

function toAnalyticsRequest(parameters: CreateExportBody['parameters']): AnalyticsRequest {
  return {
    eventIds: parameters.eventIds,
    eventType: parameters.eventType,
    mode: parameters.mode,
    eventStatuses: parameters.eventStatuses,
    from: parameters.from,
    to: parameters.to,
    geoLevel: parameters.geoLevel,
  };
}

function freezeParameters(
  body: CreateExportBody,
  eventIds: readonly string[],
  role: ActorContext['role'],
  membershipId: string,
  idempotencyKey: string | undefined,
): FrozenExportParameters {
  const source = body.parameters;
  const frozen: FrozenExportParameters = {
    eventIds: [...eventIds],
    requestedByRole: role,
    membershipId,
  };

  if (source.eventType !== undefined) {
    frozen.eventType = source.eventType;
  }

  if (source.mode !== undefined) {
    frozen.mode = source.mode;
  }

  if (source.eventStatuses !== undefined) {
    frozen.eventStatuses = [...source.eventStatuses];
  }

  if (source.from !== undefined) {
    frozen.from = source.from.toISOString();
  }

  if (source.to !== undefined) {
    frozen.to = source.to.toISOString();
  }

  if (source.geoLevel !== undefined) {
    frozen.geoLevel = source.geoLevel;
  }

  if (idempotencyKey !== undefined) {
    frozen.idempotencyKey = idempotencyKey;
  }

  return frozen;
}
