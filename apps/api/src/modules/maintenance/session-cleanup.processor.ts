import { Prisma, type PrismaClient } from '@prisma/client';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { JobProcessor } from '../../worker/processors.js';

const CLEANUP_BATCH_SIZE = 500;
const MAX_CLEANUP_BATCHES = 40;

export interface SessionCleanupDependencies {
  client: PrismaClient;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
  retentionDays: number;
}

interface DeletedSessionRow {
  organization_id: string | null;
}

// WORKERS_ARCHITECTURE.md §6.4: only purge sessions whose absolute expiry is
// older than the retention window, and never touch rotation/reuse chains:
// rows with replaced_by_session_id and rows referenced as a replacement are
// preserved so refresh-token reuse detection keeps its evidence.
export function createSessionCleanupProcessor(deps: SessionCleanupDependencies): JobProcessor {
  return async (): Promise<void> => {
    const cutoff = new Date(deps.clock.now().getTime() - deps.retentionDays * 24 * 60 * 60 * 1000);
    const deletedByOrganization = new Map<string, number>();
    let totalDeleted = 0;

    for (let batch = 0; batch < MAX_CLEANUP_BATCHES; batch += 1) {
      const deleted = await deps.client.$queryRaw<DeletedSessionRow[]>(Prisma.sql`
        WITH target AS (
          SELECT s.id
          FROM sessions s
          WHERE s.absolute_expires_at < ${cutoff}
            AND s.replaced_by_session_id IS NULL
            AND NOT EXISTS (
              SELECT 1
              FROM sessions replacement
              WHERE replacement.replaced_by_session_id = s.id
            )
          ORDER BY s.absolute_expires_at ASC
          LIMIT ${CLEANUP_BATCH_SIZE}
          FOR UPDATE SKIP LOCKED
        )
        DELETE FROM sessions s
        USING target
        WHERE s.id = target.id
        RETURNING s.organization_id
      `);

      if (deleted.length === 0) {
        break;
      }

      totalDeleted += deleted.length;

      for (const row of deleted) {
        if (row.organization_id !== null) {
          deletedByOrganization.set(
            row.organization_id,
            (deletedByOrganization.get(row.organization_id) ?? 0) + 1,
          );
        }
      }

      deps.logger.info(
        { batch: batch + 1, deleted: deleted.length },
        'Expired session cleanup batch processed',
      );

      if (deleted.length < CLEANUP_BATCH_SIZE) {
        break;
      }
    }

    for (const [organizationId, count] of deletedByOrganization) {
      await recordAuditBestEffort(deps.audit, deps.logger, {
        organizationId,
        actorUserId: null,
        category: 'ORGANIZATION',
        actionType: 'SESSIONS_PURGED',
        resourceType: 'session',
        resourceId: null,
        result: 'SUCCESS',
        metadata: { count, retentionDays: deps.retentionDays },
      });
    }

    deps.logger.info({ totalDeleted }, 'Expired session cleanup completed');
  };
}
