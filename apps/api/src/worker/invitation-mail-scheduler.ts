import type { Queue } from 'bullmq';
import type { Logger } from 'pino';
import {
    INVITATION_MAIL_SCHEDULE,
    JOB_NAMES,
} from '../shared/queue/queue-config.js';

const SCHEDULER_ID = 'invitations:mail-dispatch';

export async function ensureInvitationMailSchedule(
    queue: Queue,
    logger: Logger,
): Promise<void> {
    await queue.upsertJobScheduler(
        SCHEDULER_ID,
        { every: INVITATION_MAIL_SCHEDULE.every },
        {
            name: JOB_NAMES.invitationMailDispatch,
            data: {},
            opts: {
                removeOnComplete: { count: 100 },
                removeOnFail: { age: 7 * 24 * 60 * 60 },
            },
        },
    );

    logger.info(
        {
            schedulerId: SCHEDULER_ID,
            intervalMs: INVITATION_MAIL_SCHEDULE.every,
        },
        'Invitation mail dispatch schedule registered',
    );
}