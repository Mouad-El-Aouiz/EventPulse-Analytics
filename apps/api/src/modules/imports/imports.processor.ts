import type { Import, Prisma, PrismaClient } from '@prisma/client';
import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import { serializeCsv } from './csv.js';
import {
  StorageObjectNotFoundError,
  type PrivateStorage,
} from '../../shared/storage/private-storage.js';
import type { DatabaseClient } from '../../shared/database/database-client.js';
import { CheckInsRepository } from '../check-ins/check-ins.repository.js';
import { ParticipantsRepository } from '../participants/participants.repository.js';
import { RegistrationsRepository } from '../registrations/registrations.repository.js';
import { TransactionsRepository } from '../transactions/transactions.repository.js';
import { parseImportFile, type ParsedRow } from './import-parser.js';
import { CsvParseError } from './csv.js';
import { ImportsRepository } from './imports.repository.js';
import {
  ImportWriter,
  type ImportRowWriteResult,
  type ImportWriterContext,
} from './import-writer.js';
import type { JobProcessor } from '../../worker/processors.js';

const IMPORT_TRANSACTION_TIMEOUT_MS = 15 * 60_000;
const IMPORT_TRANSACTION_MAX_WAIT_MS = 10_000;
const PROGRESS_INTERVAL_ROWS = 500;
const ERROR_MESSAGE_LIMIT = 500;
const REPORT_ROW_LIMIT = 100_000;

export interface ImportJobData {
  importId: string;
  organizationId: string;
}

interface ImportRowError {
  rowNumber: number;
  column: string;
  code: string;
  message: string;
}

class ImportFatalError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ImportFatalError';
  }
}

export interface ImportsProcessorDependencies {
  client: PrismaClient;
  storage: PrivateStorage;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
  maxRows: number;
}

function isImportJobData(value: unknown): value is ImportJobData {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const data = value as Record<string, unknown>;

  return typeof data.importId === 'string' && typeof data.organizationId === 'string';
}

function isFinalAttempt(job: Job): boolean {
  const attempts = job.opts.attempts ?? 1;
  return job.attemptsMade + 1 >= attempts;
}

export function createImportProcessor(deps: ImportsProcessorDependencies): JobProcessor {
  const imports = new ImportsRepository(deps.client);
  const writer = new ImportWriter({
    imports,
    participants: new ParticipantsRepository(deps.client),
    registrations: new RegistrationsRepository(deps.client),
    transactions: new TransactionsRepository(deps.client),
    checkIns: new CheckInsRepository(deps.client),
  });

  async function markFailed(
    organizationId: string,
    importId: string,
    error: unknown,
  ): Promise<void> {
    const code = error instanceof ImportFatalError ? error.code : 'IMPORT_FAILED';
    const message =
      error instanceof ImportFatalError ? error.message : 'The import could not be processed.';

    await imports
      .update(organizationId, importId, {
        status: 'FAILED',
        completedAt: deps.clock.now(),
        errorCode: code,
        errorMessage: message.slice(0, ERROR_MESSAGE_LIMIT),
      })
      .catch((updateError: unknown) => {
        deps.logger.error(
          { importId, organizationId, errorCode: code },
          'Failed to mark import as failed',
        );
        void updateError;
      });
  }

  async function processRecord(job: Job, record: Import): Promise<void> {
    const organizationId = record.organizationId;
    const storageKey = record.storageKey;

    if (storageKey === null) {
      throw new ImportFatalError(
        'IMPORT_SOURCE_MISSING',
        'The import source file is missing.',
      );
    }

    let source: Buffer;

    try {
      source = await deps.storage.getBuffer(storageKey);
    } catch (error) {
      if (error instanceof StorageObjectNotFoundError) {
        throw new ImportFatalError('IMPORT_SOURCE_MISSING', 'The import source file is missing.');
      }

      throw error;
    }

    let text: string;

    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(source);
    } catch {
      throw new ImportFatalError('IMPORT_FILE_INVALID', 'The import file is not valid UTF-8.');
    }

    let parsed: ReturnType<typeof parseImportFile>;

    try {
      parsed = parseImportFile(record.type, text, deps.maxRows, deps.clock.now());
    } catch (error) {
      if (error instanceof CsvParseError) {
        throw new ImportFatalError('IMPORT_FILE_INVALID', 'The CSV document is malformed.');
      }

      throw error;
    }

    if (parsed.headerErrors.length > 0) {
      throw new ImportFatalError('IMPORT_HEADER_INVALID', 'The CSV header is invalid.');
    }

    if (parsed.tooManyRows) {
      throw new ImportFatalError('IMPORT_ROWS_LIMIT_EXCEEDED', 'The row limit was exceeded.');
    }

    const now = deps.clock.now();

    const summary = await deps.client.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const event =
          record.eventId === null
            ? null
            : await imports.findEvent(organizationId, record.eventId, tx);

        if (record.eventId !== null && event === null) {
          throw new ImportFatalError(
            'IMPORT_EVENT_NOT_FOUND',
            'The target event no longer exists.',
          );
        }

        const context: ImportWriterContext = {
          organizationId,
          event,
          userId: record.createdByUserId,
          strategy: record.duplicateStrategy,
          now,
        };
        const counters = { created: 0, updated: 0, skipped: 0, invalid: 0 };
        const errors: ImportRowError[] = [];
        let processed = 0;
        let errorRows = 0;

        const applyRows = async <T>(
          rows: ParsedRow<T>[],
          write: (value: T) => Promise<ImportRowWriteResult>,
        ): Promise<void> => {
          for (const row of rows) {
            processed += 1;

            if (!row.result.ok) {
              errorRows += 1;

              for (const error of row.result.errors) {
                if (errors.length < REPORT_ROW_LIMIT) {
                  errors.push({ rowNumber: row.rowNumber, ...error });
                }
              }
            } else {
              const result = await write(row.result.value);

              if (result.ok) {
                switch (result.outcome) {
                  case 'CREATED':
                    counters.created += 1;
                    break;
                  case 'UPDATED':
                    counters.updated += 1;
                    break;
                  case 'SKIPPED':
                    counters.skipped += 1;
                    break;
                  case 'INVALID_RECORDED':
                    counters.invalid += 1;
                    break;
                }
              } else {
                errorRows += 1;

                for (const error of result.errors) {
                  if (errors.length < REPORT_ROW_LIMIT) {
                    errors.push({ rowNumber: row.rowNumber, ...error });
                  }
                }
              }
            }

            if (processed % PROGRESS_INTERVAL_ROWS === 0) {
              const percent = Math.min(
                99,
                Math.floor((processed / Math.max(parsed.totalRows, 1)) * 100),
              );
              await job.updateProgress(percent).catch(() => undefined);
            }
          }
        };

        switch (parsed.rows.type) {
          case 'PARTICIPANTS':
            await applyRows(parsed.rows.rows, (value) =>
              writer.writeParticipant(tx as DatabaseClient, context, value),
            );
            break;
          case 'REGISTRATIONS':
            await applyRows(parsed.rows.rows, (value) =>
              writer.writeRegistration(tx as DatabaseClient, context, value),
            );
            break;
          case 'CHECKINS':
            await applyRows(parsed.rows.rows, (value) =>
              writer.writeCheckIn(tx as DatabaseClient, context, value),
            );
            break;
          case 'PAYMENTS':
            await applyRows(parsed.rows.rows, (value) =>
              writer.writePayment(tx as DatabaseClient, context, value),
            );
            break;
        }

        let errorReportKey: string | null = null;

        if (errors.length > 0) {
          errorReportKey = `imports/${organizationId}/${record.id}/errors.csv`;
          const rows: string[][] = [
            ['row_number', 'column', 'error_code', 'message'],
            ...errors.map((error) => [
              String(error.rowNumber),
              error.column,
              error.code,
              error.message,
            ]),
          ];

          await deps.storage.put(errorReportKey, Buffer.from(serializeCsv(rows), 'utf8'));
        }

        const successRows = processed - errorRows;
        const previewMetadata: Prisma.InputJsonValue = {
          delimiter: parsed.delimiter,
          columns: parsed.columns,
          totalRows: parsed.totalRows,
          createdRows: counters.created,
          updatedRows: counters.updated,
          skippedRows: counters.skipped,
          invalidRows: counters.invalid,
          errorRows,
        };

        await imports.update(
          organizationId,
          record.id,
          {
            status: 'COMPLETED',
            totalRows: parsed.totalRows,
            processedRows: processed,
            successRows,
            errorRows,
            errorReportKey,
            previewMetadata,
            completedAt: deps.clock.now(),
            errorCode: null,
            errorMessage: null,
          },
          tx,
        );

        return { totalRows: parsed.totalRows, successRows, errorRows, counters };
      },
      {
        isolationLevel: 'ReadCommitted',
        maxWait: IMPORT_TRANSACTION_MAX_WAIT_MS,
        timeout: IMPORT_TRANSACTION_TIMEOUT_MS,
      },
    );

    await recordAuditBestEffort(deps.audit, deps.logger, {
      organizationId,
      actorUserId: null,
      category: 'INGESTION',
      actionType: 'IMPORT_COMPLETED',
      resourceType: 'import',
      resourceId: record.id,
      result: 'SUCCESS',
      metadata: {
        type: record.type,
        totalRows: summary.totalRows,
        successRows: summary.successRows,
        errorRows: summary.errorRows,
        createdRows: summary.counters.created,
        updatedRows: summary.counters.updated,
        skippedRows: summary.counters.skipped,
        invalidRows: summary.counters.invalid,
      },
    });

    deps.logger.info(
      {
        importId: record.id,
        organizationId,
        totalRows: summary.totalRows,
        errorRows: summary.errorRows,
      },
      'Import processed',
    );
  }

  return async (job: Job): Promise<void> => {
    if (!isImportJobData(job.data)) {
      throw new ImportFatalError('IMPORT_JOB_INVALID', 'The import job payload is invalid.');
    }

    const { importId, organizationId } = job.data;
    const record = await imports.findById(organizationId, importId);

    if (record === null) {
      deps.logger.warn({ importId, organizationId }, 'Import job references an unknown import');
      return;
    }

    if (record.status === 'COMPLETED' || record.status === 'FAILED') {
      deps.logger.info(
        { importId, organizationId, status: record.status },
        'Import job skipped because the import is already terminal',
      );
      return;
    }

    const claimed = await imports.claimForProcessing(organizationId, importId, deps.clock.now());

    if (!claimed) {
      deps.logger.warn({ importId, organizationId }, 'Import could not be claimed for processing');
      return;
    }

    await recordAuditBestEffort(deps.audit, deps.logger, {
      organizationId,
      actorUserId: null,
      category: 'INGESTION',
      actionType: 'IMPORT_STARTED',
      resourceType: 'import',
      resourceId: importId,
      result: 'SUCCESS',
      metadata: { type: record.type },
    });

    try {
      await processRecord(job, { ...record, status: 'PROCESSING' });
    } catch (error) {
      deps.logger.error(
        {
          importId,
          organizationId,
          attempt: job.attemptsMade + 1,
          maxAttempts: job.opts.attempts ?? 1,
          errorCode: error instanceof ImportFatalError ? error.code : 'IMPORT_FAILED',
        },
        'Import processing failed',
      );

      if (isFinalAttempt(job)) {
        await markFailed(organizationId, importId, error);
        await recordAuditBestEffort(deps.audit, deps.logger, {
          organizationId,
          actorUserId: null,
          category: 'INGESTION',
          actionType: 'IMPORT_FAILED',
          resourceType: 'import',
          resourceId: importId,
          result: 'FAILURE',
          metadata: {
            type: record.type,
            errorCode: error instanceof ImportFatalError ? error.code : 'IMPORT_FAILED',
          },
        });
      }

      throw error;
    }
  };
}
