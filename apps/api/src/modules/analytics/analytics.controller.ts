import type { RequestHandler } from 'express';
import { singleResponse } from '../../http/responses.js';
import { requireActor } from '../../shared/http/request-context.js';
import type { AnalyticsFacade } from './analytics.facade.js';
import type { AnalyticsRequest } from './analytics.types.js';
import type { AdvancedQuery, AnalyticsEventParams, AnalyticsQuery } from './analytics.schemas.js';

export class AnalyticsController {
  constructor(private readonly facade: AnalyticsFacade) {}

  readonly catalog: RequestHandler = (_req, res) => {
    res.status(200).json(singleResponse({ kpis: this.facade.getCatalog() }));
  };

  readonly overview: RequestHandler = async (req, res) => {
    const result = await this.facade.overview(
      requireActor(req),
      toRequest(req.query as unknown as AnalyticsQuery),
    );
    res.status(200).json(singleResponse(result));
  };

  readonly revenue: RequestHandler = async (req, res) => {
    const result = await this.facade.revenue(
      requireActor(req),
      toRequest(req.query as unknown as AnalyticsQuery),
    );
    res.status(200).json(singleResponse(result));
  };

  readonly audience: RequestHandler = async (req, res) => {
    const result = await this.facade.audience(
      requireActor(req),
      toRequest(req.query as unknown as AnalyticsQuery),
    );
    res.status(200).json(singleResponse(result));
  };

  readonly exhibitors: RequestHandler = async (req, res) => {
    const result = await this.facade.exhibitors(
      requireActor(req),
      toRequest(req.query as unknown as AnalyticsQuery),
    );
    res.status(200).json(singleResponse(result));
  };

  readonly event: RequestHandler = async (req, res) => {
    const { eventId } = req.params as AnalyticsEventParams;
    const result = await this.facade.event(
      requireActor(req),
      eventId,
      toRequest(req.query as unknown as AnalyticsQuery),
    );
    res.status(200).json(singleResponse(result));
  };

  readonly compare: RequestHandler = async (req, res) => {
    const result = await this.facade.compare(
      requireActor(req),
      toRequest(req.query as unknown as AnalyticsQuery),
    );
    res.status(200).json(singleResponse(result));
  };

  readonly advanced: RequestHandler = async (req, res) => {
    const query = req.query as unknown as AdvancedQuery;
    const result = await this.facade.advanced(requireActor(req), toRequest(query), query.kpis);
    res.status(200).json(singleResponse(result));
  };
}

function toRequest(query: AnalyticsQuery): AnalyticsRequest {
  return {
    eventIds: query.eventIds,
    eventType: query.eventType,
    mode: query.mode,
    eventStatuses: query.eventStatuses,
    from: query.from,
    to: query.to,
    comparePrevious: query.compare === true,
    geoLevel: query.geoLevel,
  };
}
