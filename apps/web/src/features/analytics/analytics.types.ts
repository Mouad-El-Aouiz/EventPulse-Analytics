import type {
  AnalyticsResponse,
  EventStatus,
  EventType,
  KpiCode,
  KpiUnit,
  NaReason,
} from '@/features/overview/overview.types';

export type AnalyticsMode = 'current' | 'historical' | 'dedicated';

export type AnalyticsGeoLevel = 'country' | 'region' | 'city';

export const ANALYTICS_EVENT_TYPES: EventType[] = [
  'EXHIBITION',
  'CONFERENCE',
  'WORKSHOP',
  'TRADE_SHOW',
  'OTHER',
];

export const ANALYTICS_MODES: AnalyticsMode[] = ['current', 'historical', 'dedicated'];

export const ANALYTICS_GEO_LEVELS: AnalyticsGeoLevel[] = ['country', 'region', 'city'];

export const ANALYTICS_MODE_LABELS: Record<AnalyticsMode, string> = {
  current: 'Périmètre actuel',
  historical: 'Historique',
  dedicated: 'Événement dédié',
};

export const ANALYTICS_GEO_LEVEL_LABELS: Record<AnalyticsGeoLevel, string> = {
  country: 'Pays',
  region: 'Région',
  city: 'Ville',
};

export interface AnalyticsScope {
  eventId: string;
  eventType: EventType | '';
  mode: AnalyticsMode | '';
  geoLevel: AnalyticsGeoLevel;
}

export interface AnalyticsQueryParams {
  from: string;
  to: string;
  comparePrevious: boolean;
  eventId?: string;
  eventType?: EventType;
  mode?: AnalyticsMode;
  geoLevel?: AnalyticsGeoLevel;
}

export interface AdvancedQueryParams extends AnalyticsQueryParams {
  kpis?: KpiCode[];
}

export interface EventAnalyticsResponse extends AnalyticsResponse {
  event: {
    id: string;
    name: string;
    status: EventStatus;
    startAt: string;
    timezone: string;
  };
}

export type KpiFamily = 'registrations' | 'attendance' | 'revenue' | 'exhibitors' | 'audience';

export type KpiScopeKind = 'organization' | 'event_scoped' | 'snapshot' | 'distribution';

export type KpiDateField =
  | 'registered_at'
  | 'checked_in_at'
  | 'paid_at'
  | 'refunded_at'
  | 'reserved_at'
  | 'created_at'
  | 'cohort'
  | 'snapshot';

export interface KpiDefinition {
  code: KpiCode;
  name: string;
  unit: KpiUnit;
  family: KpiFamily;
  scopeKind: KpiScopeKind;
  dateField: KpiDateField;
  naReasons: NaReason[];
}

export const KPI_FAMILY_LABELS: Record<KpiFamily, string> = {
  registrations: 'Inscriptions',
  attendance: 'Présence',
  revenue: 'Revenus',
  exhibitors: 'Exposants',
  audience: 'Audience',
};

export const KPI_UNIT_LABELS: Record<KpiUnit, string> = {
  count: 'Nombre',
  percent: 'Pourcentage',
  EUR: 'Montant (EUR)',
};

export const KPI_SCOPE_LABELS: Record<KpiScopeKind, string> = {
  organization: 'Organisation',
  event_scoped: 'Événement',
  snapshot: 'Instantané',
  distribution: 'Répartition',
};
