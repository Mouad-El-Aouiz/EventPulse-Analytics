import express, { type RequestHandler, type Router } from 'express';
import { validateRequest } from '../../middleware/validate-request.js';
import { requireRole } from '../../shared/http/authorization.js';
import type { AnalyticsController } from './analytics.controller.js';
import {
  advancedQuerySchema,
  analyticsEventParamsSchema,
  analyticsQuerySchema,
} from './analytics.schemas.js';

export interface AnalyticsRoutesDependencies {
  controller: AnalyticsController;
  authenticate: RequestHandler;
  tenantContext: RequestHandler;
  userRateLimit: RequestHandler;
}

export function createAnalyticsRouter(deps: AnalyticsRoutesDependencies): Router {
  const router = express.Router();

  router.use(deps.authenticate, deps.tenantContext, deps.userRateLimit);

  router.get('/kpis', deps.controller.catalog);
  router.get(
    '/overview',
    validateRequest({ query: analyticsQuerySchema }),
    deps.controller.overview,
  );
  router.get(
    '/events/:eventId',
    validateRequest({ params: analyticsEventParamsSchema, query: analyticsQuerySchema }),
    deps.controller.event,
  );
  router.get('/revenue', validateRequest({ query: analyticsQuerySchema }), deps.controller.revenue);
  router.get(
    '/audience',
    validateRequest({ query: analyticsQuerySchema }),
    deps.controller.audience,
  );
  router.get(
    '/exhibitors',
    validateRequest({ query: analyticsQuerySchema }),
    deps.controller.exhibitors,
  );
  router.get('/compare', validateRequest({ query: analyticsQuerySchema }), deps.controller.compare);
  router.get(
    '/advanced',
    requireRole('OWNER', 'ANALYST'),
    validateRequest({ query: advancedQuerySchema }),
    deps.controller.advanced,
  );

  return router;
}
