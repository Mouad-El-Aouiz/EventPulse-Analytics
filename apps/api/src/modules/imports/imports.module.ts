import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getPrismaClient } from '../../database/prisma.js';
import { JOB_NAMES, queueJobOptions } from '../../shared/queue/queue-config.js';
import { getImportsQueue } from '../../shared/queue/queues.js';
import { getPrivateStorage } from '../../shared/storage/private-storage.js';
import { getSharedAuthRuntime, type SharedAuthRuntime } from '../auth/auth.module.js';
import { ImportsController } from './imports.controller.js';
import { ImportsRepository } from './imports.repository.js';
import { createImportsRouter } from './imports.routes.js';
import { ImportsService } from './imports.service.js';

export interface ImportsModule {
  importsRouter: ReturnType<typeof createImportsRouter>;
}

export async function enqueueImportJob(importId: string, organizationId: string): Promise<void> {
  const queue = getImportsQueue();
  await queue.add(
    JOB_NAMES.importProcess,
    { importId, organizationId },
    { ...queueJobOptions(), jobId: importId },
  );
}

export function createImportsModule(
  auth: SharedAuthRuntime = getSharedAuthRuntime(),
): ImportsModule {
  const service = new ImportsService({
    repository: new ImportsRepository(getPrismaClient()),
    storage: getPrivateStorage(),
    audit: auth.audit,
    clock: auth.clock,
    logger,
    enqueueImport: enqueueImportJob,
    maxFileBytes: env.IMPORT_MAX_FILE_BYTES,
    maxRows: env.IMPORT_MAX_ROWS,
    schemaVersion: env.IMPORT_SCHEMA_VERSION,
  });
  const controller = new ImportsController(service, env.IMPORT_MAX_FILE_BYTES);

  return {
    importsRouter: createImportsRouter({
      controller,
      authenticate: auth.authenticate,
      tenantContext: auth.tenantContext,
      userRateLimit: auth.userRateLimit,
    }),
  };
}
