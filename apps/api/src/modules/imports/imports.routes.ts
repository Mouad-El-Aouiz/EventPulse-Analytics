import express, { type RequestHandler, type Router } from 'express';
import { validateRequest } from '../../middleware/validate-request.js';
import { requireRole } from '../../shared/http/authorization.js';
import type { ImportsController } from './imports.controller.js';
import {
  importErrorParamsSchema,
  importListQuerySchema,
  importParamsSchema,
  signedContentQuerySchema,
} from './imports.schemas.js';

export interface ImportsRoutesDependencies {
  controller: ImportsController;
  authenticate: RequestHandler;
  tenantContext: RequestHandler;
  userRateLimit: RequestHandler;
}

function noStore(_req: express.Request, res: express.Response, next: express.NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function createImportsRouter(deps: ImportsRoutesDependencies): Router {
  const router = express.Router();
  const accessOperators = requireRole('OWNER', 'ADMIN', 'EVENT_MANAGER');

  // Signed capability link: the HMAC token replaces the bearer session for this
  // single file and expires with EXPORT_SIGNED_URL_TTL_SECONDS.
  router.get(
    '/:importId/errors/content',
    noStore,
    validateRequest({ params: importErrorParamsSchema, query: signedContentQuerySchema }),
    deps.controller.readErrorReportContent,
  );

  router.use(noStore, deps.authenticate, deps.tenantContext, deps.userRateLimit);

  router.get(
    '/',
    accessOperators,
    validateRequest({ query: importListQuerySchema }),
    deps.controller.listImports,
  );
  router.post('/preview', accessOperators, deps.controller.previewImport);
  router.post('/', accessOperators, deps.controller.createImport);
  router.get(
    '/:importId',
    accessOperators,
    validateRequest({ params: importParamsSchema }),
    deps.controller.getImport,
  );
  router.get(
    '/:importId/errors',
    accessOperators,
    validateRequest({ params: importParamsSchema }),
    deps.controller.downloadErrorReport,
  );

  return router;
}
