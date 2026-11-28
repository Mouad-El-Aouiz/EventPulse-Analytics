import type { PrismaClient } from '@prisma/client';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { PrivateStorage } from '../../shared/storage/private-storage.js';
import { ExportsRepository } from '../exports/exports.repository.js';
import type { JobProcessor } from '../../worker/processors.js';

const PURGE_BATCH_SIZE = 200;
const MAX_PURGE_BATCHES = 25;

export interface ExportPurgeDependencies {
  client: PrismaClient;
  storage: PrivateStorage;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
}

// WORKERS_ARCHITECTURE.md §5.6/§6.2: delete the stored object first, then mark
// EXPIRED. A failed deletion leaves the export COMPLETED so the next hourly run
// retries it, and an already-absent object is not an error.
export function createExportPurgeProcessor(deps: ExportPurgeDependencies): JobProcessor {
  const repository = new ExportsRepository(deps.client);

  return async (): Promise<void> => {
    const now = deps.clock.now();
    const purgedByOrganization = new Map<string, number>();
    let totalPurged = 0;

    for (let batch = 0; batch < MAX_PURGE_BATCHES; batch += 1) {
      const expired = await repository.findExpiredCompleted(now, PURGE_BATCH_SIZE);

      if (expired.length === 0) {
        break;
      }

      let batchPurged = 0;

      for (const record of expired) {
        try {
          if (record.storageKey !== null) {
            await deps.storage.delete(record.storageKey);
          }
        } catch (error) {
          deps.logger.error(
            { exportId: record.id, organizationId: record.organizationId },
            'Failed to delete an expired export file; status left unchanged',
          );
          void error;
          continue;
        }

        const marked = await repository.markExpired(record.organizationId, record.id);

        if (marked) {
          batchPurged += 1;
          totalPurged += 1;
          purgedByOrganization.set(
            record.organizationId,
            (purgedByOrganization.get(record.organizationId) ?? 0) + 1,
          );
        }
      }

      deps.logger.info(
        { batch: batch + 1, candidates: expired.length, purged: batchPurged },
        'Expired export purge batch processed',
      );

      if (batchPurged === 0) {
        break;
      }
    }

    for (const [organizationId, count] of purgedByOrganization) {
      await recordAuditBestEffort(deps.audit, deps.logger, {
        organizationId,
        actorUserId: null,
        category: 'SENSITIVE_DATA',
        actionType: 'EXPORT_FILES_PURGED',
        resourceType: 'export',
        resourceId: null,
        result: 'SUCCESS',
        metadata: { count },
      });
    }

    deps.logger.info({ totalPurged }, 'Expired export purge completed');
  };
}
