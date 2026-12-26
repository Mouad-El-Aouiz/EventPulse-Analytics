import type { PrismaClient } from '@prisma/client';
import type { Queue } from 'bullmq';
import type { Logger } from 'pino';
import type { Clock } from '../../shared/ports/clock.port.js';
import { queueJobOptions, JOB_NAMES } from '../../shared/queue/queue-config.js';
import type { JobProcessor } from '../../worker/processors.js';

const DISPATCH_BATCH_SIZE = 100;
const JOB_ID_PREFIX = 'invitation-mail';

export interface InvitationMailDispatchDependencies {
    client: PrismaClient;
    queue: Queue;
    clock: Clock;
    logger: Logger;
}

export function createInvitationMailDispatchProcessor(
    deps: InvitationMailDispatchDependencies,
): JobProcessor {
    return async (): Promise<void> => {
        const now = deps.clock.now();

        const pendingEntries = await deps.client.invitationMailOutbox.findMany({
            where: {
                status: 'PENDING',
                availableAt: { lte: now },
                invitation: {
                    is: {
                        status: 'PENDING',
                        expiresAt: { gt: now },
                    },
                },
            },
            select: {
                id: true,
                availableAt: true,
            },
            orderBy: [{ availableAt: 'asc' }, { createdAt: 'asc' }],
            take: DISPATCH_BATCH_SIZE,
        });

        let queuedCount = 0;

        for (const entry of pendingEntries) {
            await deps.queue.add(
                JOB_NAMES.invitationMailSend,
                { outboxId: entry.id },
                {
                    ...queueJobOptions(),
                    jobId: `${JOB_ID_PREFIX}-${entry.id}-${entry.availableAt.getTime()}`,
                },
            );

            queuedCount += 1;
        }

        deps.logger.info(
            {
                foundCount: pendingEntries.length,
                queuedCount,
                batchSize: DISPATCH_BATCH_SIZE,
            },
            'Invitation mail dispatch completed',
        );
    };
}