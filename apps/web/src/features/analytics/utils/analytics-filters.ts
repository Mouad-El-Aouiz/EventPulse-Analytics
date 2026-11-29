import type { EventType } from '@/features/overview/overview.types';
import type { OverviewFilters } from '@/features/overview/utils/overview-filters';
import {
  ANALYTICS_EVENT_TYPES,
  ANALYTICS_GEO_LEVELS,
  ANALYTICS_MODES,
  type AnalyticsGeoLevel,
  type AnalyticsMode,
  type AnalyticsQueryParams,
  type AnalyticsScope,
} from '../analytics.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidAnalyticsUuid(value: string): boolean {
  return UUID.test(value);
}

export function readAnalyticsScope(params: URLSearchParams): AnalyticsScope {
  const eventId = params.get('eventId') ?? '';
  const eventType = params.get('eventType') ?? '';
  const mode = params.get('mode') ?? '';
  const geoLevel = params.get('geoLevel') ?? '';

  return {
    eventId: isValidAnalyticsUuid(eventId) ? eventId : '',
    eventType: ANALYTICS_EVENT_TYPES.includes(eventType as EventType)
      ? (eventType as EventType)
      : '',
    mode: ANALYTICS_MODES.includes(mode as AnalyticsMode) ? (mode as AnalyticsMode) : '',
    geoLevel: ANALYTICS_GEO_LEVELS.includes(geoLevel as AnalyticsGeoLevel)
      ? (geoLevel as AnalyticsGeoLevel)
      : 'country',
  };
}

export function writeAnalyticsScope(
  scope: Partial<AnalyticsScope>,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of ['eventId', 'eventType', 'mode', 'geoLevel']) {
    params.delete(key);
  }

  if (scope.eventId !== undefined && isValidAnalyticsUuid(scope.eventId)) {
    params.set('eventId', scope.eventId);
  }

  if (scope.eventType !== undefined && scope.eventType !== '') {
    params.set('eventType', scope.eventType);
  }

  if (scope.mode !== undefined && scope.mode !== '') {
    params.set('mode', scope.mode);
  }

  if (scope.geoLevel !== undefined && scope.geoLevel !== 'country') {
    params.set('geoLevel', scope.geoLevel);
  }

  return params;
}

export function toAnalyticsQuery(
  filters: OverviewFilters,
  scope: AnalyticsScope,
): AnalyticsQueryParams {
  return {
    from: filters.from.toISOString(),
    to: filters.to.toISOString(),
    comparePrevious: filters.comparePrevious,
    eventId: scope.eventId === '' ? undefined : scope.eventId,
    eventType: scope.eventType === '' ? undefined : scope.eventType,
    mode: scope.mode === '' ? undefined : scope.mode,
    geoLevel: scope.geoLevel,
  };
}

export function readAdvancedKpiCodes(params: URLSearchParams): string[] {
  const raw = params.get('kpis');

  if (raw === null) {
    return [];
  }

  return Array.from(
    new Set(
      raw
        .split(',')
        .map((code) => code.trim())
        .filter(Boolean),
    ),
  );
}

export function writeAdvancedKpiCodes(
  codes: string[] | null,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);
  params.delete('kpis');

  if (codes !== null && codes.length > 0) {
    params.set('kpis', codes.join(','));
  }

  return params;
}
