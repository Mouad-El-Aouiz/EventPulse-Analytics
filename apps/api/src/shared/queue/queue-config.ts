import type { JobsOptions } from 'bullmq';

export const QUEUE_NAMES = {
  imports: 'imports',
  exports: 'exports',
  maintenance: 'maintenance',
  invitations: 'invitations',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const JOB_NAMES = {
  importProcess: 'import.process',
  exportGenerate: 'export.generate',
  exportPurge: 'export.purge',
  sessionCleanup: 'session.cleanup',
  passwordResetCleanup: 'password-reset.cleanup',
  importFilePurge: 'import-file.purge',
  invitationMailDispatch: 'invitation-mail.dispatch',
  invitationMailSend: 'invitation-mail.send',
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];

// Jobs are retried up to three times with backoff delays of 5 seconds,
// 30 seconds, and 2 minutes.
export const JOB_ATTEMPTS = 3;
export const BACKOFF_DELAYS_MS = [5_000, 30_000, 120_000] as const;
export const CUSTOM_BACKOFF_TYPE = 'eventpulse-backoff';

export const IMPORT_JOB_TIMEOUT_MS = 15 * 60_000;
export const EXPORT_JOB_TIMEOUT_MS = 10 * 60_000;
export const MAINTENANCE_JOB_TIMEOUT_MS = 5 * 60_000;

export const KEEP_LAST_COMPLETED_JOBS = 1_000;
export const KEEP_FAILED_JOB_AGE_SECONDS = 7 * 24 * 60 * 60;

export function queueJobOptions(): JobsOptions {
  return {
    attempts: JOB_ATTEMPTS,
    backoff: { type: CUSTOM_BACKOFF_TYPE },
    removeOnComplete: { count: KEEP_LAST_COMPLETED_JOBS },
    removeOnFail: { age: KEEP_FAILED_JOB_AGE_SECONDS },
  };
}

export function backoffDelayForAttempt(attemptsMade: number): number {
  return (
    BACKOFF_DELAYS_MS[attemptsMade - 1] ??
    BACKOFF_DELAYS_MS[BACKOFF_DELAYS_MS.length - 1] ??
    BACKOFF_DELAYS_MS[0] ??
    5_000
  );
}

export const MAINTENANCE_SCHEDULES = {
  exportPurge: { every: 60 * 60_000 },
  sessionCleanup: { every: 24 * 60 * 60_000 },
  passwordResetCleanup: { every: 24 * 60 * 60_000 },
  importFilePurge: { every: 24 * 60 * 60_000 },
} as const;

export const INVITATION_MAIL_SCHEDULE = {
  every: 30_000,
} as const;
