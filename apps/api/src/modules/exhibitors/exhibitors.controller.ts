import type { RequestHandler } from 'express';
import { paginatedResponse, singleResponse } from '../../http/responses.js';
import { requireActor, requestMetadata } from '../../shared/http/request-context.js';
import type { ExhibitorsService } from './exhibitors.service.js';
import type {
  BoothListQuery,
  BoothParams,
  CreateBoothBody,
  CreateExhibitorBody,
  CreateReservationBody,
  ExhibitorListQuery,
  ExhibitorParams,
  ReservationListQuery,
  ReservationParams,
  UpdateBoothBody,
  UpdateExhibitorBody,
} from './exhibitors.schemas.js';

export class ExhibitorsController {
  constructor(private readonly service: ExhibitorsService) {}

  readonly listExhibitorCandidates: RequestHandler = async (req, res) => {
    const params = req.params as { eventId: string };
    const query = req.query as unknown as ExhibitorListQuery;
    const page = await this.service.listCandidates(requireActor(req), params.eventId, query);
    res.status(200).json(
      paginatedResponse(
        page.items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
          updatedAt: item.updatedAt.toISOString(),
        })),
        { limit: query.limit, nextCursor: page.nextCursor },
      ),
    );
  };

  readonly listExhibitors: RequestHandler = async (req, res) => {
    const query = req.query as unknown as ExhibitorListQuery;
    const page = await this.service.list(requireActor(req), query);
    res.status(200).json(
      paginatedResponse(
        page.items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
          updatedAt: item.updatedAt.toISOString(),
        })),
        { limit: query.limit, nextCursor: page.nextCursor },
      ),
    );
  };

  readonly getExhibitor: RequestHandler = async (req, res) => {
    const params = req.params as unknown as ExhibitorParams;
    const item = await this.service.get(requireActor(req), params.exhibitorId);
    res.status(200).json(
      singleResponse({
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }),
    );
  };

  readonly createExhibitor: RequestHandler = async (req, res) => {
    const item = await this.service.create(
      requireActor(req),
      req.body as CreateExhibitorBody,
      requestMetadata(req),
    );
    res.status(201).json(
      singleResponse({
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }),
    );
  };

  readonly updateExhibitor: RequestHandler = async (req, res) => {
    const params = req.params as unknown as ExhibitorParams;
    const item = await this.service.update(
      requireActor(req),
      params.exhibitorId,
      req.body as UpdateExhibitorBody,
      requestMetadata(req),
    );
    res.status(200).json(
      singleResponse({
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }),
    );
  };

  readonly deleteExhibitor: RequestHandler = async (req, res) => {
    const params = req.params as unknown as ExhibitorParams;
    await this.service.remove(requireActor(req), params.exhibitorId, requestMetadata(req));
    res.status(204).send();
  };

  readonly listBooths: RequestHandler = async (req, res) => {
    const params = req.params as { eventId: string };
    const query = req.query as unknown as BoothListQuery;
    const page = await this.service.listBooths(requireActor(req), params.eventId, query);
    res
      .status(200)
      .json(paginatedResponse(page.items, { limit: query.limit, nextCursor: page.nextCursor }));
  };

  readonly getBooth: RequestHandler = async (req, res) => {
    const params = req.params as unknown as BoothParams;
    const item = await this.service.getBooth(requireActor(req), params.eventId, params.boothId);
    res.status(200).json(singleResponse(item));
  };

  readonly createBooth: RequestHandler = async (req, res) => {
    const params = req.params as { eventId: string };
    const item = await this.service.createBooth(
      requireActor(req),
      params.eventId,
      req.body as CreateBoothBody,
      requestMetadata(req),
    );
    res.status(201).json(singleResponse(item));
  };

  readonly updateBooth: RequestHandler = async (req, res) => {
    const params = req.params as unknown as BoothParams;
    const item = await this.service.updateBooth(
      requireActor(req),
      params.eventId,
      params.boothId,
      req.body as UpdateBoothBody,
      requestMetadata(req),
    );
    res.status(200).json(singleResponse(item));
  };

  readonly deleteBooth: RequestHandler = async (req, res) => {
    const params = req.params as unknown as BoothParams;
    await this.service.removeBooth(
      requireActor(req),
      params.eventId,
      params.boothId,
      requestMetadata(req),
    );
    res.status(204).send();
  };

  readonly listReservations: RequestHandler = async (req, res) => {
    const params = req.params as { eventId: string };
    const query = req.query as unknown as ReservationListQuery;
    const page = await this.service.listReservations(requireActor(req), params.eventId, query);
    res
      .status(200)
      .json(paginatedResponse(page.items, { limit: query.limit, nextCursor: page.nextCursor }));
  };

  readonly createReservation: RequestHandler = async (req, res) => {
    const params = req.params as { eventId: string };
    const item = await this.service.createReservation(
      requireActor(req),
      params.eventId,
      req.body as CreateReservationBody,
      requestMetadata(req),
    );
    res.status(201).json(singleResponse(item));
  };

  readonly getReservation: RequestHandler = async (req, res) => {
    const params = req.params as unknown as ReservationParams;
    const item = await this.service.getReservation(requireActor(req), params.reservationId);
    res.status(200).json(singleResponse(item));
  };

  readonly releaseReservation: RequestHandler = async (req, res) => {
    const params = req.params as unknown as ReservationParams;
    const item = await this.service.releaseReservation(
      requireActor(req),
      params.reservationId,
      requestMetadata(req),
    );
    res.status(200).json(singleResponse(item));
  };
}
