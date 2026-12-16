import express, { type RequestHandler, type Router } from 'express';
import { validateRequest } from '../../middleware/validate-request.js';
import { requireRole } from '../../shared/http/authorization.js';
import type { ExhibitorsController } from './exhibitors.controller.js';
import {
  boothListQuerySchema,
  boothParamsSchema,
  createBoothBodySchema,
  createExhibitorBodySchema,
  createReservationBodySchema,
  eventParamsSchema,
  exhibitorListQuerySchema,
  exhibitorParamsSchema,
  reservationListQuerySchema,
  reservationParamsSchema,
  updateBoothBodySchema,
  updateExhibitorBodySchema,
} from './exhibitors.schemas.js';

export function createExhibitorsRouter(deps: {
  controller: ExhibitorsController;
  authenticate: RequestHandler;
  tenantContext: RequestHandler;
  userRateLimit: RequestHandler;
}): Router {
  const router = express.Router();
  const operators = requireRole('OWNER', 'ADMIN', 'EVENT_MANAGER');
  const admins = requireRole('OWNER', 'ADMIN');

  router.use(deps.authenticate, deps.tenantContext, deps.userRateLimit);

  router.get(
    '/events/:eventId/exhibitors',
    operators,
    validateRequest({ params: eventParamsSchema, query: exhibitorListQuerySchema }),
    deps.controller.listExhibitorCandidates,
  );

  router.get(
    '/exhibitors',
    operators,
    validateRequest({ query: exhibitorListQuerySchema }),
    deps.controller.listExhibitors,
  );
  router.post(
    '/exhibitors',
    operators,
    validateRequest({ body: createExhibitorBodySchema }),
    deps.controller.createExhibitor,
  );
  router.get(
    '/exhibitors/:exhibitorId',
    operators,
    validateRequest({ params: exhibitorParamsSchema }),
    deps.controller.getExhibitor,
  );
  router.patch(
    '/exhibitors/:exhibitorId',
    operators,
    validateRequest({ params: exhibitorParamsSchema, body: updateExhibitorBodySchema }),
    deps.controller.updateExhibitor,
  );
  router.delete(
    '/exhibitors/:exhibitorId',
    admins,
    validateRequest({ params: exhibitorParamsSchema }),
    deps.controller.deleteExhibitor,
  );

  router.get(
    '/events/:eventId/booths',
    operators,
    validateRequest({ params: eventParamsSchema, query: boothListQuerySchema }),
    deps.controller.listBooths,
  );
  router.post(
    '/events/:eventId/booths',
    operators,
    validateRequest({ params: eventParamsSchema, body: createBoothBodySchema }),
    deps.controller.createBooth,
  );
  router.get(
    '/events/:eventId/booths/:boothId',
    operators,
    validateRequest({ params: boothParamsSchema }),
    deps.controller.getBooth,
  );
  router.patch(
    '/events/:eventId/booths/:boothId',
    operators,
    validateRequest({ params: boothParamsSchema, body: updateBoothBodySchema }),
    deps.controller.updateBooth,
  );
  router.delete(
    '/events/:eventId/booths/:boothId',
    operators,
    validateRequest({ params: boothParamsSchema }),
    deps.controller.deleteBooth,
  );

  router.get(
    '/events/:eventId/booth-reservations',
    operators,
    validateRequest({ params: eventParamsSchema, query: reservationListQuerySchema }),
    deps.controller.listReservations,
  );
  router.post(
    '/events/:eventId/booth-reservations',
    operators,
    validateRequest({ params: eventParamsSchema, body: createReservationBodySchema }),
    deps.controller.createReservation,
  );
  router.get(
    '/booth-reservations/:reservationId',
    operators,
    validateRequest({ params: reservationParamsSchema }),
    deps.controller.getReservation,
  );
  router.post(
    '/booth-reservations/:reservationId/release',
    operators,
    validateRequest({ params: reservationParamsSchema }),
    deps.controller.releaseReservation,
  );

  return router;
}
