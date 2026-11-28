import { env } from '../../config/env.js';
import { getPrismaClient } from '../../database/prisma.js';
import { getSharedAuthRuntime, type SharedAuthRuntime } from '../auth/auth.module.js';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsFacade } from './analytics.facade.js';
import { createAnalyticsRouter } from './analytics.routes.js';

export interface AnalyticsModule {
  analyticsRouter: ReturnType<typeof createAnalyticsRouter>;
  facade: AnalyticsFacade;
}

export function createAnalyticsModule(
  auth: SharedAuthRuntime = getSharedAuthRuntime(),
): AnalyticsModule {
  const facade = new AnalyticsFacade({
    client: getPrismaClient(),
    clock: auth.clock,
    maxCompareEvents: env.ANALYTICS_MAX_COMPARE_EVENTS,
  });
  const controller = new AnalyticsController(facade);

  return {
    analyticsRouter: createAnalyticsRouter({
      controller,
      authenticate: auth.authenticate,
      tenantContext: auth.tenantContext,
      userRateLimit: auth.userRateLimit,
    }),
    facade,
  };
}
