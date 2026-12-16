import { logger } from '../../config/logger.js';
import { getPrismaClient } from '../../database/prisma.js';
import { PrismaUnitOfWork } from '../../shared/database/database-client.js';
import { getSharedAuthRuntime, type SharedAuthRuntime } from '../auth/auth.module.js';
import { ExhibitorsController } from './exhibitors.controller.js';
import { ExhibitorsRepository } from './exhibitors.repository.js';
import { createExhibitorsRouter } from './exhibitors.routes.js';
import { ExhibitorsService } from './exhibitors.service.js';

export function createExhibitorsModule(auth: SharedAuthRuntime = getSharedAuthRuntime()) {
  const client = getPrismaClient();
  const service = new ExhibitorsService({
    repository: new ExhibitorsRepository(client),
    unitOfWork: new PrismaUnitOfWork(client),
    audit: auth.audit,
    clock: auth.clock,
    logger,
  });
  const controller = new ExhibitorsController(service);

  return createExhibitorsRouter({
    controller,
    authenticate: auth.authenticate,
    tenantContext: auth.tenantContext,
    userRateLimit: auth.userRateLimit,
  });
}
