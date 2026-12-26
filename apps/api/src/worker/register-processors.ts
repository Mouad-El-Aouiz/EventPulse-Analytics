import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getPrivateStorage } from '../shared/storage/private-storage.js';
import { systemClock } from '../shared/ports/clock.port.js';
import { getInvitationsQueue } from '../shared/queue/queues.js';
import { PrismaAuditWriter } from '../modules/audit/audit.writer.js';
import { createImportProcessor } from '../modules/imports/imports.processor.js';
import { createExportProcessor } from '../modules/exports/exports.processor.js';
import { createExportPurgeProcessor } from '../modules/maintenance/export-purge.processor.js';
import { createImportFilePurgeProcessor } from '../modules/maintenance/import-file-purge.processor.js';
import { createPasswordResetCleanupProcessor } from '../modules/maintenance/password-reset-cleanup.processor.js';
import { createSessionCleanupProcessor } from '../modules/maintenance/session-cleanup.processor.js';
import { createInvitationMailDispatchProcessor } from '../modules/organizations/invitation-mail-dispatch.processor.js';
import { getSharedAuthRuntime } from '../modules/auth/auth.module.js';
import { createInvitationMailSendProcessor } from '../modules/organizations/invitation-mail-send.processor.js';
import { JOB_NAMES } from '../shared/queue/queue-config.js';
import { registerJobProcessor } from './processors.js';

let registered = false;

// Processors are registered once per process, before workers start consuming.
// Each sub-phase adds its processor factory: imports (4C.3), exports (4C.5),
// maintenance (4C.6).
export function registerDefaultProcessors(client: PrismaClient): void {
  if (registered) {
    return;
  }

  const audit = new PrismaAuditWriter(client);

  const authRuntime = getSharedAuthRuntime();

  registerJobProcessor(
    JOB_NAMES.invitationMailDispatch,
    createInvitationMailDispatchProcessor({
      client,
      queue: getInvitationsQueue(),
      clock: systemClock,
      logger,
    }),
  );

  registerJobProcessor(
    JOB_NAMES.invitationMailSend,
    createInvitationMailSendProcessor({
      client,
      mail: authRuntime.mail,
      clock: systemClock,
      logger,
      encryptionKey: Buffer.from(env.MAIL_ENCRYPTION_KEY!, 'base64'),
    }),
  );

  registerJobProcessor(
    JOB_NAMES.importProcess,
    createImportProcessor({
      client,
      storage: getPrivateStorage(),
      audit,
      clock: systemClock,
      logger,
      maxRows: env.IMPORT_MAX_ROWS,
    }),
  );

  registerJobProcessor(
    JOB_NAMES.exportGenerate,
    createExportProcessor({
      client,
      storage: getPrivateStorage(),
      audit,
      clock: systemClock,
      logger,
      maxCompareEvents: env.ANALYTICS_MAX_COMPARE_EVENTS,
    }),
  );

  const maintenanceDependencies = {
    client,
    audit,
    clock: systemClock,
    logger,
  };

  registerJobProcessor(
    JOB_NAMES.exportPurge,
    createExportPurgeProcessor({
      ...maintenanceDependencies,
      storage: getPrivateStorage(),
    }),
  );

  registerJobProcessor(
    JOB_NAMES.sessionCleanup,
    createSessionCleanupProcessor({
      ...maintenanceDependencies,
      retentionDays: env.MAINTENANCE_SESSION_RETENTION_DAYS,
    }),
  );

  registerJobProcessor(
    JOB_NAMES.passwordResetCleanup,
    createPasswordResetCleanupProcessor({
      ...maintenanceDependencies,
      retentionDays: env.MAINTENANCE_PASSWORD_RESET_RETENTION_DAYS,
    }),
  );

  registerJobProcessor(
    JOB_NAMES.importFilePurge,
    createImportFilePurgeProcessor({
      ...maintenanceDependencies,
      storage: getPrivateStorage(),
      retentionDays: env.IMPORT_FILE_RETENTION_DAYS,
    }),
  );

  registered = true;
}
