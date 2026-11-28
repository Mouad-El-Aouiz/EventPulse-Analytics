import { describe, expect, it, vi } from 'vitest';
import type { Queue } from 'bullmq';
import type { Logger } from 'pino';
import { JOB_NAMES, MAINTENANCE_SCHEDULES } from '../../../src/shared/queue/queue-config.js';
import { ensureMaintenanceSchedules } from '../../../src/worker/maintenance-scheduler.js';

type SchedulerTemplate = { name: string; data: unknown; opts: Record<string, unknown> };

function fakeQueue() {
  return {
    upsertJobScheduler: vi
      .fn<(...args: [string, { every: number }, SchedulerTemplate]) => Promise<void>>()
      .mockResolvedValue(undefined),
    removeJobScheduler: vi.fn<(id: string) => Promise<boolean>>().mockResolvedValue(true),
  };
}

function fakeLogger(): Logger {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as Logger;
}

describe('ensureMaintenanceSchedules', () => {
  it('registers the three always-on maintenance jobs when import retention is disabled', async () => {
    const queue = fakeQueue();
    const logger = fakeLogger();

    await ensureMaintenanceSchedules(queue as unknown as Queue, logger, {
      importFileRetentionEnabled: false,
    });

    const calls = queue.upsertJobScheduler.mock.calls;

    expect(calls.map(([id]) => id)).toEqual([
      'maintenance:export-purge',
      'maintenance:session-cleanup',
      'maintenance:password-reset-cleanup',
    ]);
    expect(calls.map(([, , options]) => options.name)).toEqual([
      JOB_NAMES.exportPurge,
      JOB_NAMES.sessionCleanup,
      JOB_NAMES.passwordResetCleanup,
    ]);
    expect(calls[0]?.[1].every).toBe(MAINTENANCE_SCHEDULES.exportPurge.every);
    expect(calls[1]?.[1].every).toBe(MAINTENANCE_SCHEDULES.sessionCleanup.every);
    expect(calls[2]?.[1].every).toBe(MAINTENANCE_SCHEDULES.passwordResetCleanup.every);

    for (const [, , options] of calls) {
      expect(options).toMatchObject({
        data: {},
        opts: {
          removeOnComplete: { count: 100 },
          removeOnFail: { age: 7 * 24 * 60 * 60 },
        },
      });
      expect(options.opts).not.toHaveProperty('timeout');
    }

    expect(queue.removeJobScheduler).toHaveBeenCalledWith('maintenance:import-file-purge');
    expect(logger.warn).toHaveBeenCalledWith(
      { schedulerId: 'maintenance:import-file-purge' },
      'Import file retention is not configured; import-file.purge is disabled',
    );
    expect(logger.info).toHaveBeenCalledWith(
      {
        schedules: [
          JOB_NAMES.exportPurge,
          JOB_NAMES.sessionCleanup,
          JOB_NAMES.passwordResetCleanup,
        ],
        importFilePurgeEnabled: false,
      },
      'Maintenance schedules registered',
    );
  });

  it('registers the import purge schedule when retention is configured', async () => {
    const queue = fakeQueue();
    const logger = fakeLogger();

    await ensureMaintenanceSchedules(queue as unknown as Queue, logger, {
      importFileRetentionEnabled: true,
    });

    const calls = queue.upsertJobScheduler.mock.calls;

    expect(calls.map(([id]) => id)).toEqual([
      'maintenance:export-purge',
      'maintenance:session-cleanup',
      'maintenance:password-reset-cleanup',
      'maintenance:import-file-purge',
    ]);
    expect(calls[3]?.[2].name).toBe(JOB_NAMES.importFilePurge);
    expect(calls[3]?.[1].every).toBe(MAINTENANCE_SCHEDULES.importFilePurge.every);
    expect(queue.removeJobScheduler).not.toHaveBeenCalled();
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('uses stable scheduler ids so restarts replace instead of duplicate', async () => {
    const first = fakeQueue();
    const second = fakeQueue();

    await ensureMaintenanceSchedules(first as unknown as Queue, fakeLogger(), {
      importFileRetentionEnabled: true,
    });
    await ensureMaintenanceSchedules(second as unknown as Queue, fakeLogger(), {
      importFileRetentionEnabled: true,
    });

    expect(second.upsertJobScheduler.mock.calls.map(([id]) => id)).toEqual(
      first.upsertJobScheduler.mock.calls.map(([id]) => id),
    );
  });
});
