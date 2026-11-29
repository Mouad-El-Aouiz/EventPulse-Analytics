import type { PrismaClient } from '@prisma/client';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { PrivateStorage } from '../../shared/storage/private-storage.js';
import { ImportsRepository } from '../imports/imports.repository.js';
import type { JobProcessor } from '../../worker/processors.js';

const PURGE_BATCH_SIZE = 100;
const MAX_PURGE_BATCHES = 25;

export interface ImportFilePurgeDependencies {
  client: PrismaClient;
  storage: PrivateStorage;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
  // Undefined until the Phase 1 open decision on import file retention is
  // taken; in that case the processor is a no-op and the scheduler never
  // enqueues it (see maintenance-scheduler.ts).
  retentionDays: number | undefined;
}

export function createImportFilePurgeProcessor(deps: ImportFilePurgeDependencies): JobProcessor {
  const repository = new ImportsRepository(deps.client);

  return async (): Promise<void> => {
    if (deps.retentionDays === undefined) {
      deps.logger.warn('Import file retention is not configured; purge is skipped');
      return;
    }

    const cutoff = new Date(deps.clock.now().getTime() - deps.retentionDays * 24 * 60 * 60 * 1000);
    const purgedByOrganization = new Map<string, number>();
    let totalPurged = 0;

    for (let batch = 0; batch < MAX_PURGE_BATCHES; batch += 1) {
      const candidates = await repository.findPurgeableFiles(cutoff, PURGE_BATCH_SIZE);

      if (candidates.length === 0) {
        break;
      }

      let batchPurged = 0;

      for (const record of candidates) {
        try {
          const sourceExists = await deps.storage.exists(record.storageKey);
          const reportExists =
            record.errorReportKey !== null
              ? await deps.storage.exists(record.errorReportKey)
              : false;

          // Records stay selectable (storage_key is mandatory); skip those whose
          // files are already gone so a purged import is never counted twice.
          if (!sourceExists && !reportExists) {
            continue;
          }

          await deps.storage.delete(record.storageKey);

          if (record.errorReportKey !== null) {
            await deps.storage.delete(record.errorReportKey);
          }
        } catch (error) {
          deps.logger.error(
            { importId: record.id, organizationId: record.organizationId },
            'Failed to delete import files; record left for the next run',
          );
          void error;
          continue;
        }

        if (record.errorReportKey !== null) {
          await repository
            .update(record.organizationId, record.id, { errorReportKey: null })
            .catch(() => undefined);
        }

        batchPurged += 1;
        totalPurged += 1;
        purgedByOrganization.set(
          record.organizationId,
          (purgedByOrganization.get(record.organizationId) ?? 0) + 1,
        );
      }

      deps.logger.info(
        { batch: batch + 1, candidates: candidates.length, purged: batchPurged },
        'Import file purge batch processed',
      );

      if (batchPurged === 0) {
        break;
      }
    }

    for (const [organizationId, count] of purgedByOrganization) {
      await recordAuditBestEffort(deps.audit, deps.logger, {
        organizationId,
        actorUserId: null,
        category: 'INGESTION',
        actionType: 'IMPORT_FILES_PURGED',
        resourceType: 'import',
        resourceId: null,
        result: 'SUCCESS',
        metadata: { count, retentionDays: deps.retentionDays },
      });
    }

    deps.logger.info({ totalPurged }, 'Import file purge completed');
  };
}
