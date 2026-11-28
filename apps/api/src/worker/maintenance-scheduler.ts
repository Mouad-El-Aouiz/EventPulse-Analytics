import type { Queue } from 'bullmq';
import type { Logger } from 'pino';
import { JOB_NAMES, MAINTENANCE_SCHEDULES } from '../shared/queue/queue-config.js';

const SCHEDULER_IDS = {
  exportPurge: 'maintenance:export-purge',
  sessionCleanup: 'maintenance:session-cleanup',
  passwordResetCleanup: 'maintenance:password-reset-cleanup',
  importFilePurge: 'maintenance:import-file-purge',
} as const;

export interface MaintenanceScheduleOptions {
  importFileRetentionEnabled: boolean;
}

// Scheduler entries are idempotent: upsertJobScheduler replaces the existing
// definition with the same id, so restarting the worker never duplicates them.
export async function ensureMaintenanceSchedules(
  queue: Queue,
  logger: Logger,
  options: MaintenanceScheduleOptions,
): Promise<void> {
  const definitions = [
    {
      id: SCHEDULER_IDS.exportPurge,
      name: JOB_NAMES.exportPurge,
      every: MAINTENANCE_SCHEDULES.exportPurge.every,
    },
    {
      id: SCHEDULER_IDS.sessionCleanup,
      name: JOB_NAMES.sessionCleanup,
      every: MAINTENANCE_SCHEDULES.sessionCleanup.every,
    },
    {
      id: SCHEDULER_IDS.passwordResetCleanup,
      name: JOB_NAMES.passwordResetCleanup,
      every: MAINTENANCE_SCHEDULES.passwordResetCleanup.every,
    },
    ...(options.importFileRetentionEnabled
      ? [
          {
            id: SCHEDULER_IDS.importFilePurge,
            name: JOB_NAMES.importFilePurge,
            every: MAINTENANCE_SCHEDULES.importFilePurge.every,
          },
        ]
      : []),
  ];

  for (const definition of definitions) {
    await queue.upsertJobScheduler(
      definition.id,
      { every: definition.every },
      {
        name: definition.name,
        data: {},
        opts: {
          // Maintenance jobs are short and must never carry business payloads.
          removeOnComplete: { count: 100 },
          removeOnFail: { age: 7 * 24 * 60 * 60 },
        },
      },
    );
  }

  if (!options.importFileRetentionEnabled) {
    await queue.removeJobScheduler(SCHEDULER_IDS.importFilePurge);
    logger.warn(
      { schedulerId: SCHEDULER_IDS.importFilePurge },
      'Import file retention is not configured; import-file.purge is disabled',
    );
  }

  logger.info(
    {
      schedules: definitions.map((definition) => definition.name),
      importFilePurgeEnabled: options.importFileRetentionEnabled,
    },
    'Maintenance schedules registered',
  );
}
