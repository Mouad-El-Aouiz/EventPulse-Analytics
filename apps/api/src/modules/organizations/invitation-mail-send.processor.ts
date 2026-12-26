import type { PrismaClient } from '@prisma/client';
import { UnrecoverableError, type Job } from 'bullmq';
import type { Logger } from 'pino';
import { decryptMailToken } from '../../shared/crypto/mail-token-encryption.js';
import type { MailPort } from '../../shared/ports/mail.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { JobProcessor } from '../../worker/processors.js';

const GENERIC_SEND_ERROR = 'INVITATION_MAIL_SEND_FAILED';
const DECRYPTION_ERROR = 'INVITATION_TOKEN_DECRYPTION_FAILED';
const INVALID_INVITATION_ERROR = 'INVITATION_NOT_SENDABLE';

interface InvitationMailSendJobData {
    outboxId: string;
}

export interface InvitationMailSendDependencies {
    client: PrismaClient;
    mail: MailPort;
    clock: Clock;
    logger: Logger;
    encryptionKey: Buffer;
}

function isJobData(value: unknown): value is InvitationMailSendJobData {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    return typeof (value as Record<string, unknown>).outboxId === 'string';
}

function isFinalAttempt(job: Job): boolean {
    return job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
}

function safeErrorCode(error: unknown): string {
    if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof error.code === 'string' &&
        /^[A-Z0-9_]{1,100}$/.test(error.code)
    ) {
        return error.code;
    }

    return GENERIC_SEND_ERROR;
}

export function createInvitationMailSendProcessor(
    deps: InvitationMailSendDependencies,
): JobProcessor {
    return async (job: Job): Promise<void> => {
        if (!isJobData(job.data)) {
            throw new UnrecoverableError('Invalid invitation mail job payload');
        }

        const { outboxId } = job.data;

        const outbox = await deps.client.invitationMailOutbox.findUnique({
            where: { id: outboxId },
            include: {
                invitation: {
                    include: {
                        organization: true,
                        invitedByUser: {
                            select: { displayName: true },
                        },
                    },
                },
            },
        });

        if (outbox === null || outbox.status !== 'PENDING') {
            return;
        }

        const now = deps.clock.now();
        const invitation = outbox.invitation;

        if (invitation.status !== 'PENDING' || invitation.expiresAt <= now) {
            await deps.client.invitationMailOutbox.updateMany({
                where: { id: outboxId, status: 'PENDING' },
                data: {
                    status: 'FAILED',
                    lastErrorCode: INVALID_INVITATION_ERROR,
                },
            });

            return;
        }

        let invitationToken: string;

        try {
            invitationToken = decryptMailToken(
                {
                    ciphertext: outbox.tokenCiphertext,
                    iv: outbox.tokenIv,
                    authTag: outbox.tokenAuthTag,
                },
                deps.encryptionKey,
                invitation.id,
            );
        } catch {
            await deps.client.invitationMailOutbox.updateMany({
                where: { id: outboxId, status: 'PENDING' },
                data: {
                    status: 'FAILED',
                    lastErrorCode: DECRYPTION_ERROR,
                },
            });

            throw new UnrecoverableError(
                'Invitation token could not be decrypted',
            );
        }

        const sendTime = deps.clock.now();

        const currentOutbox = await deps.client.invitationMailOutbox.findFirst({
            where: {
                id: outboxId,
                status: 'PENDING',
                invitation: {
                    status: 'PENDING',
                    expiresAt: { gt: sendTime },
                },
            },
            select: {
                id: true,
                availableAt: true,
            },
        });

        if (currentOutbox === null) {
            await deps.client.invitationMailOutbox.updateMany({
                where: {
                    id: outboxId,
                    status: 'PENDING',
                },
                data: {
                    status: 'FAILED',
                    lastErrorCode: INVALID_INVITATION_ERROR,
                },
            });

            return;
        }

        const attemptUpdate = await deps.client.invitationMailOutbox.updateMany({
            where: {
                id: outboxId,
                status: 'PENDING',
            },
            data: {
                attempts: { increment: 1 },
            },
        });

        if (attemptUpdate.count === 0) {
            return;
        }

        try {
            await deps.mail.sendOrganizationInvitation({
                to: invitation.email,
                organizationName: invitation.organization.name,
                inviterName: invitation.invitedByUser.displayName,
                role: invitation.role,
                invitationToken,
                expiresAt: invitation.expiresAt,
                idempotencyKey: `invitation-mail/${currentOutbox.id}/${currentOutbox.availableAt.getTime()}`,
            });
        } catch (error) {
            const errorCode = safeErrorCode(error);
            const finalAttempt = isFinalAttempt(job);

            if (finalAttempt) {
                await deps.client.invitationMailOutbox.updateMany({
                    where: {
                        id: outboxId,
                        status: 'PENDING',
                    },
                    data: {
                        status: 'FAILED',
                        lastErrorCode: errorCode,
                    },
                });
            }

            deps.logger[finalAttempt ? 'error' : 'warn'](
                {
                    outboxId,
                    errorCode,
                    attempt: job.attemptsMade + 1,
                    finalAttempt,
                },
                'Invitation email delivery failed',
            );

            throw error;
        }

        // Resend a accepté l'envoi.
        // Une erreur PostgreSQL ici doit provoquer un retry BullMQ,
        // sans transformer l'envoi accepté en échec de livraison.
        const result = await deps.client.invitationMailOutbox.updateMany({
            where: {
                id: outboxId,
                status: 'PENDING',
            },
            data: {
                status: 'SENT',
                sentAt: deps.clock.now(),
                lastErrorCode: null,
            },
        });

        if (result.count === 0) {
            deps.logger.warn(
                { outboxId },
                'Invitation email accepted by provider but outbox state was already changed',
            );

            return;
        }

        deps.logger.info(
            { outboxId },
            'Invitation email sent',
        );
    };
}
