import express, { type RequestHandler, type Router } from 'express';
import { validateRequest } from '../../middleware/validate-request.js';
import { requireRole } from '../../shared/http/authorization.js';
import type { ExportsController } from './exports.controller.js';
import {
  createExportBodySchema,
  exportListQuerySchema,
  exportParamsSchema,
  exportSignedQuerySchema,
} from './exports.schemas.js';

export interface ExportsRoutesDependencies {
  controller: ExportsController;
  authenticate: RequestHandler;
  tenantContext: RequestHandler;
  userRateLimit: RequestHandler;
}

const REPORT_READERS = requireRole('OWNER', 'ADMIN', 'EVENT_MANAGER', 'ANALYST');

function noStore(_req: express.Request, res: express.Response, next: express.NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function createExportsRouter(deps: ExportsRoutesDependencies): Router {
  const router = express.Router();

  // Signed capability link, verified by HMAC and bounded by
  // EXPORT_SIGNED_URL_TTL_SECONDS; the bearer session is not required here.
  router.get(
    '/:exportId/content',
    noStore,
    validateRequest({ params: exportParamsSchema, query: exportSignedQuerySchema }),
    deps.controller.readExportContent,
  );

  router.use(noStore, deps.authenticate, deps.tenantContext, deps.userRateLimit);

  router.get(
    '/',
    REPORT_READERS,
    validateRequest({ query: exportListQuerySchema }),
    deps.controller.listExports,
  );
  router.post(
    '/',
    REPORT_READERS,
    validateRequest({ body: createExportBodySchema }),
    deps.controller.createExport,
  );
  router.get(
    '/:exportId',
    REPORT_READERS,
    validateRequest({ params: exportParamsSchema }),
    deps.controller.getExport,
  );
  router.get(
    '/:exportId/download',
    REPORT_READERS,
    validateRequest({ params: exportParamsSchema }),
    deps.controller.downloadExport,
  );

  return router;
}

export function createReportsRouter(deps: ExportsRoutesDependencies): Router {
  const router = express.Router();

  router.use(noStore, deps.authenticate, deps.tenantContext, deps.userRateLimit);
  router.get('/catalog', REPORT_READERS, deps.controller.catalog);

  return router;
}
