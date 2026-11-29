import { Prisma, type PrismaClient } from '@prisma/client';
import type { Logger } from 'pino';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { JobProcessor } from '../../worker/processors.js';

const CLEANUP_BATCH_SIZE = 500;
const MAX_CLEANUP_BATCHES = 40;

export interface PasswordResetCleanupDependencies {
  client: PrismaClient;
  clock: Clock;
  logger: Logger;
  retentionDays: number;
}

interface DeletedTokenRow {
  id: string;
}

// WORKERS_ARCHITECTURE.md §6.4: purge reset tokens whose expiry is older than
// the retention window. Tokens are not organization-scoped, so the run is
// logged with volumes instead of an organization audit entry.
export function createPasswordResetCleanupProcessor(
  deps: PasswordResetCleanupDependencies,
): JobProcessor {
  return async (): Promise<void> => {
    const cutoff = new Date(deps.clock.now().getTime() - deps.retentionDays * 24 * 60 * 60 * 1000);
    let totalDeleted = 0;

    for (let batch = 0; batch < MAX_CLEANUP_BATCHES; batch += 1) {
      const deleted = await deps.client.$queryRaw<DeletedTokenRow[]>(Prisma.sql`
        WITH target AS (
          SELECT token.id
          FROM password_reset_tokens token
          WHERE token.expires_at < ${cutoff}
          ORDER BY token.expires_at ASC
          LIMIT ${CLEANUP_BATCH_SIZE}
          FOR UPDATE SKIP LOCKED
        )
        DELETE FROM password_reset_tokens token
        USING target
        WHERE token.id = target.id
        RETURNING token.id
      `);

      if (deleted.length === 0) {
        break;
      }

      totalDeleted += deleted.length;

      deps.logger.info(
        { batch: batch + 1, deleted: deleted.length },
        'Expired password-reset token cleanup batch processed',
      );

      if (deleted.length < CLEANUP_BATCH_SIZE) {
        break;
      }
    }

    deps.logger.info(
      { totalDeleted, retentionDays: deps.retentionDays },
      'Expired password-reset token cleanup completed',
    );
  };
}
