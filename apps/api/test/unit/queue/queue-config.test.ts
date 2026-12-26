import { describe, expect, it } from 'vitest';
import {
  BACKOFF_DELAYS_MS,
  JOB_ATTEMPTS,
  JOB_NAMES,
  MAINTENANCE_SCHEDULES,
  QUEUE_NAMES,
  backoffDelayForAttempt,
  queueJobOptions,
} from '../../../src/shared/queue/queue-config.js';

describe('queue configuration', () => {
  it('declares the four documented queues and domain.action job names', () => {
    expect(Object.values(QUEUE_NAMES)).toEqual([
      'imports',
      'exports',
      'maintenance',
      'invitations',
    ]);

    expect(JOB_NAMES.importProcess).toBe('import.process');
    expect(JOB_NAMES.exportGenerate).toBe('export.generate');
    expect(JOB_NAMES.exportPurge).toBe('export.purge');
    expect(JOB_NAMES.sessionCleanup).toBe('session.cleanup');
    expect(JOB_NAMES.passwordResetCleanup).toBe('password-reset.cleanup');
    expect(JOB_NAMES.importFilePurge).toBe('import-file.purge');
    expect(JOB_NAMES.invitationMailDispatch).toBe('invitation-mail.dispatch');
  });

  it('uses three attempts with the documented 5 s / 30 s / 2 min backoff', () => {
    expect(JOB_ATTEMPTS).toBe(3);
    expect(BACKOFF_DELAYS_MS).toEqual([5_000, 30_000, 120_000]);
    expect(backoffDelayForAttempt(1)).toBe(5_000);
    expect(backoffDelayForAttempt(2)).toBe(30_000);
    expect(backoffDelayForAttempt(3)).toBe(120_000);
    expect(backoffDelayForAttempt(4)).toBe(120_000);
  });

  it('keeps failed jobs for diagnosis and completed jobs below the quota', () => {
    const options = queueJobOptions();

    expect(options.attempts).toBe(3);
    expect(options.backoff).toEqual({ type: 'eventpulse-backoff' });
    expect(options.removeOnComplete).toEqual({ count: 1_000 });
    expect(options.removeOnFail).toEqual({ age: 7 * 24 * 60 * 60 });
  });

  it('schedules export purge hourly and the other maintenance jobs daily', () => {
    expect(MAINTENANCE_SCHEDULES.exportPurge.every).toBe(60 * 60_000);
    expect(MAINTENANCE_SCHEDULES.sessionCleanup.every).toBe(24 * 60 * 60_000);
    expect(MAINTENANCE_SCHEDULES.passwordResetCleanup.every).toBe(24 * 60 * 60_000);
    expect(MAINTENANCE_SCHEDULES.importFilePurge.every).toBe(24 * 60 * 60_000);
  });
});
