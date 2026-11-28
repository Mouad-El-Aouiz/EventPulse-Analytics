import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getPrismaClient } from '../../database/prisma.js';
import { JOB_NAMES, queueJobOptions } from '../../shared/queue/queue-config.js';
import { getExportsQueue } from '../../shared/queue/queues.js';
import { getPrivateStorage } from '../../shared/storage/private-storage.js';
import { AnalyticsFacade } from '../analytics/analytics.facade.js';
import { getSharedAuthRuntime, type SharedAuthRuntime } from '../auth/auth.module.js';
import { ExportsController } from './exports.controller.js';
import { ExportsRepository } from './exports.repository.js';
import { createExportsRouter, createReportsRouter } from './exports.routes.js';
import { ExportsService } from './exports.service.js';

export interface ExportsModule {
  exportsRouter: ReturnType<typeof createExportsRouter>;
  reportsRouter: ReturnType<typeof createReportsRouter>;
}

export async function enqueueExportJob(exportId: string, organizationId: string): Promise<void> {
  const queue = getExportsQueue();
  await queue.add(
    JOB_NAMES.exportGenerate,
    { exportId, organizationId },
    { ...queueJobOptions(), jobId: exportId },
  );
}

export function createExportsModule(
  auth: SharedAuthRuntime = getSharedAuthRuntime(),
): ExportsModule {
  const client = getPrismaClient();
  const service = new ExportsService({
    repository: new ExportsRepository(client),
    storage: getPrivateStorage(),
    facade: new AnalyticsFacade({
      client,
      clock: auth.clock,
      maxCompareEvents: env.ANALYTICS_MAX_COMPARE_EVENTS,
    }),
    audit: auth.audit,
    clock: auth.clock,
    logger,
    enqueueExport: enqueueExportJob,
  });
  const controller = new ExportsController(service);
  const routesDependencies = {
    controller,
    authenticate: auth.authenticate,
    tenantContext: auth.tenantContext,
    userRateLimit: auth.userRateLimit,
  };

  return {
    exportsRouter: createExportsRouter(routesDependencies),
    reportsRouter: createReportsRouter(routesDependencies),
  };
}
