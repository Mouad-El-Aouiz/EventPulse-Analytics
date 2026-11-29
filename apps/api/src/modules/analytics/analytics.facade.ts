import type { EventStatus, PrismaClient, Role } from '@prisma/client';
import type { Clock } from '../../shared/ports/clock.port.js';
import { systemClock } from '../../shared/ports/clock.port.js';
import type {
  AnalyticsPeriod,
  AnalyticsPeriodView,
  AnalyticsPrincipal,
  AnalyticsRequest,
  AnalyticsResponse,
  AnalyticsScopeView,
  ComparisonEventResult,
  ComparisonResponse,
  EventAnalyticsResponse,
  GeoLevel,
  KpiResult,
  ResolvedScope,
} from './analytics.types.js';
import {
  analyticsComparisonUnavailableError,
  analyticsKpiInvalidError,
  analyticsScopeInvalidError,
  previousPeriod,
  resolvePeriod,
} from './analytics.errors.js';
import { allowedEventStatuses } from './event-inclusion-policy.js';
import { AnalyticsRepository, type MetricsOptions } from './analytics.repository.js';
import { assembleKpis, attachComparison } from './kpi-assembler.js';
import { isKpiCode, KPI_CATALOG, type KpiCode } from './kpi-catalog.js';
import { ScopeResolver } from './scope-resolver.js';

export const OVERVIEW_KPIS: readonly KpiCode[] = [
  'REG-001',
  'REG-002',
  'PAR-001',
  'REV-003',
  'REV-004',
  'REV-005',
  'EXH-004',
  'CHK-002',
];

export const EVENT_ANALYTICS_KPIS: readonly KpiCode[] = [
  'REG-001',
  'REG-002',
  'CHK-001',
  'CHK-002',
  'CHK-003',
  'CHK-004',
  'CHK-005',
  'REV-003',
  'EXH-004',
];

export const REVENUE_KPIS: readonly KpiCode[] = [
  'REV-001',
  'REV-002',
  'REV-003',
  'REV-004',
  'REV-005',
  'REV-006',
  'REV-007',
  'REV-008',
];

export const AUDIENCE_KPIS: readonly KpiCode[] = [
  'PAR-001',
  'PAR-002',
  'AUD-001',
  'AUD-002',
  'AUD-003',
  'CHK-002',
  'CHK-003',
  'CHK-005',
];

export const EXHIBITOR_KPIS: readonly KpiCode[] = ['EXH-001', 'EXH-002', 'EXH-003', 'EXH-004'];

export const COMPARISON_KPIS: readonly KpiCode[] = [
  'REG-001',
  'REG-002',
  'CHK-001',
  'CHK-002',
  'CHK-003',
  'CHK-004',
  'CHK-005',
  'REV-003',
  'EXH-004',
];

export const ALL_KPIS: readonly KpiCode[] = KPI_CATALOG.map((definition) => definition.code);

const AUDIENCE_CODES: ReadonlySet<KpiCode> = new Set(['AUD-001', 'AUD-002', 'AUD-003']);

export interface AnalyticsFacadeOptions {
  client: PrismaClient;
  clock?: Clock;
  maxCompareEvents: number;
}

export interface AnalyticsComputation {
  scope: ResolvedScope;
  period: AnalyticsPeriod | null;
  previous: AnalyticsPeriod | null;
  kpis: KpiResult[];
}

export class AnalyticsFacade {
  private readonly repository: AnalyticsRepository;
  private readonly resolver: ScopeResolver;
  private readonly clock: Clock;
  private readonly maxCompareEvents: number;

  constructor(options: AnalyticsFacadeOptions) {
    this.repository = new AnalyticsRepository(options.client);
    this.resolver = new ScopeResolver(options.client);
    this.clock = options.clock ?? systemClock;
    this.maxCompareEvents = options.maxCompareEvents;
  }

  getCatalog(): typeof KPI_CATALOG {
    return KPI_CATALOG;
  }

  async resolveScope(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
  ): Promise<ResolvedScope> {
    return this.resolver.resolve(principal, {
      mode: request.mode,
      eventType: request.eventType,
      eventStatuses: request.eventStatuses,
      eventIds: request.eventIds,
    });
  }

  async overview(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
  ): Promise<AnalyticsResponse> {
    return this.screen(principal, request, OVERVIEW_KPIS);
  }

  async revenue(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
  ): Promise<AnalyticsResponse> {
    return this.screen(principal, request, REVENUE_KPIS);
  }

  async audience(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
  ): Promise<AnalyticsResponse> {
    return this.screen(principal, request, AUDIENCE_KPIS);
  }

  async exhibitors(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
  ): Promise<AnalyticsResponse> {
    return this.screen(principal, request, EXHIBITOR_KPIS);
  }

  async advanced(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
    codes?: readonly string[],
  ): Promise<AnalyticsResponse> {
    const selected = codes === undefined ? ALL_KPIS : parseCodes(codes);

    return this.screen(principal, request, selected);
  }

  async event(
    principal: AnalyticsPrincipal,
    eventId: string,
    request: AnalyticsRequest,
  ): Promise<EventAnalyticsResponse> {
    const computation = await this.compute(
      principal,
      { ...request, eventIds: [eventId] },
      EVENT_ANALYTICS_KPIS,
    );
    const event = computation.scope.events[0];

    if (event === undefined) {
      throw analyticsScopeInvalidError('The requested event is not part of the analytics scope.');
    }

    return {
      ...this.toResponse(computation),
      event: {
        id: event.id,
        name: event.name,
        status: event.status,
        startAt: event.startAt.toISOString(),
        timezone: event.timezone,
      },
    };
  }

  async compare(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
  ): Promise<ComparisonResponse> {
    const requested = request.eventIds ?? [];

    if (requested.length < 2) {
      throw analyticsScopeInvalidError('At least two events are required for a comparison.');
    }

    const limit =
      principal.role === 'VIEWER' ? Math.min(2, this.maxCompareEvents) : this.maxCompareEvents;

    if (requested.length > limit) {
      throw analyticsScopeInvalidError(
        `A maximum of ${limit} events can be compared in a single request.`,
      );
    }

    const aggregate = await this.compute(principal, request, COMPARISON_KPIS);
    const events: ComparisonEventResult[] = [];

    for (const event of aggregate.scope.events) {
      const computation = await this.compute(
        principal,
        {
          mode: request.mode,
          eventStatuses: request.eventStatuses,
          eventType: request.eventType,
          from: request.from,
          to: request.to,
          geoLevel: request.geoLevel,
          eventIds: [event.id],
        },
        COMPARISON_KPIS,
      );

      events.push({
        event: {
          id: event.id,
          name: event.name,
          status: event.status,
          startAt: event.startAt.toISOString(),
          timezone: event.timezone,
        },
        kpis: computation.kpis,
      });
    }

    return { ...this.toResponse(aggregate), events };
  }

  private async screen(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
    codes: readonly KpiCode[],
  ): Promise<AnalyticsResponse> {
    return this.toResponse(await this.compute(principal, request, codes));
  }

  private async compute(
    principal: AnalyticsPrincipal,
    request: AnalyticsRequest,
    codes: readonly KpiCode[],
  ): Promise<AnalyticsComputation> {
    const scope = await this.resolver.resolve(principal, {
      mode: request.mode,
      eventType: request.eventType,
      eventStatuses: request.eventStatuses,
      eventIds: request.eventIds,
    });
    const period = resolvePeriod(request.from, request.to);

    if (request.comparePrevious === true && period === null) {
      throw analyticsComparisonUnavailableError();
    }

    const wantsAudience = codes.some((code) => AUDIENCE_CODES.has(code));
    const metrics = await this.repository.collect(
      scope,
      period,
      this.metricsOptions(scope, period, request.geoLevel, wantsAudience),
    );
    const kpis = assembleKpis(codes, metrics);

    if (request.comparePrevious !== true || period === null) {
      return { scope, period, previous: null, kpis };
    }

    const previous = previousPeriod(period);
    const previousMetrics = await this.repository.collect(
      scope,
      previous,
      this.metricsOptions(scope, previous, request.geoLevel, wantsAudience),
    );

    return {
      scope,
      period,
      previous,
      kpis: attachComparison(kpis, assembleKpis(codes, previousMetrics)),
    };
  }

  private metricsOptions(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
    geoLevel: GeoLevel | undefined,
    includeAudience: boolean,
  ): MetricsOptions {
    const now = this.clock.now();
    const earliestStart = scope.events.reduce<Date | null>(
      (earliest, event) =>
        earliest === null || event.startAt < earliest ? event.startAt : earliest,
      null,
    );
    const isEventMode = scope.events.length === 1;
    const referenceDate = isEventMode
      ? (scope.events[0]?.startAt ?? period?.to ?? now)
      : (period?.to ?? now);
    const scopeStart = isEventMode
      ? (scope.events[0]?.startAt ?? period?.from ?? now)
      : (period?.from ?? earliestStart ?? now);

    return {
      geoLevel: geoLevel ?? 'country',
      referenceDate,
      scopeStart,
      priorStatuses: this.priorStatuses(scope.principal.role),
      includeAudience,
    };
  }

  private priorStatuses(role: Role): readonly EventStatus[] {
    return allowedEventStatuses(role, 'historical', undefined);
  }

  private toResponse(computation: AnalyticsComputation): AnalyticsResponse {
    const scopeView: AnalyticsScopeView = {
      mode: computation.scope.mode,
      eventIds: computation.scope.eventIds,
      eventType: computation.scope.eventType,
      timezone: computation.scope.timezone,
    };

    return {
      scope: scopeView,
      period: toPeriodView(computation.period),
      comparisonPeriod: toPeriodView(computation.previous),
      kpis: computation.kpis,
    };
  }
}

function toPeriodView(period: AnalyticsPeriod | null): AnalyticsPeriodView | null {
  return period === null ? null : { from: period.from.toISOString(), to: period.to.toISOString() };
}

function parseCodes(codes: readonly string[]): readonly KpiCode[] {
  const parsed: KpiCode[] = [];

  for (const code of codes) {
    if (!isKpiCode(code)) {
      throw analyticsKpiInvalidError(code);
    }

    if (!parsed.includes(code)) {
      parsed.push(code);
    }
  }

  if (parsed.length === 0) {
    throw analyticsKpiInvalidError('');
  }

  return parsed;
}
