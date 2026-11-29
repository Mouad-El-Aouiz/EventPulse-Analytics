export type EventType = 'EXHIBITION' | 'CONFERENCE' | 'WORKSHOP' | 'TRADE_SHOW' | 'OTHER';

export type EventStatus =
  'DRAFT' | 'PUBLISHED' | 'ONGOING' | 'COMPLETED' | 'ARCHIVED' | 'CANCELLED';

export type KpiUnit = 'count' | 'percent' | 'EUR';

export type NaReason =
  | 'NO_DATA'
  | 'ZERO_DENOMINATOR'
  | 'NO_CONFIRMED_REGISTRATIONS'
  | 'NO_CHECKINS'
  | 'NO_TRANSACTIONS'
  | 'NO_BOOTHS'
  | 'NO_VALUED_RESERVATIONS'
  | 'NO_KNOWN_VALUES'
  | 'NO_ATTENDEES';

export type KpiCode =
  | 'REG-001'
  | 'REG-002'
  | 'PAR-001'
  | 'PAR-002'
  | 'CHK-001'
  | 'CHK-002'
  | 'CHK-003'
  | 'CHK-004'
  | 'CHK-005'
  | 'REV-001'
  | 'REV-002'
  | 'REV-003'
  | 'REV-004'
  | 'REV-005'
  | 'REV-006'
  | 'REV-007'
  | 'REV-008'
  | 'EXH-001'
  | 'EXH-002'
  | 'EXH-003'
  | 'EXH-004'
  | 'AUD-001'
  | 'AUD-002'
  | 'AUD-003';

export interface KpiComparison {
  value: number | null;
  delta: number | null;
  status: 'OK' | 'N_A';
}

export interface KpiBreakdownItem {
  key: string;
  label: string;
  count: number;
  amount?: number;
  percent: number | null;
  known: boolean;
  dimension?: string;
}

export interface KpiResult {
  code: KpiCode;
  name: string;
  value: number | null;
  unit: KpiUnit;
  status: 'OK' | 'N_A';
  reason?: NaReason;
  coverage?: { valued: number; total: number };
  breakdown?: KpiBreakdownItem[];
  comparison?: KpiComparison;
}

export interface AnalyticsPeriodView {
  from: string;
  to: string;
}

export interface AnalyticsScopeView {
  mode: 'current' | 'historical' | 'dedicated';
  eventIds: string[];
  eventType: EventType | null;
  timezone: string;
}

export interface AnalyticsResponse {
  scope: AnalyticsScopeView;
  period: AnalyticsPeriodView | null;
  comparisonPeriod: AnalyticsPeriodView | null;
  kpis: KpiResult[];
}

export interface EventSummary {
  id: string;
  name: string;
  type: EventType;
  status: EventStatus;
  startAt: string;
  endAt: string;
  timezone: string;
  location: string | null;
}

export interface AnalyticsPeriodParams {
  from: string;
  to: string;
}

export interface OverviewQueryParams extends AnalyticsPeriodParams {
  comparePrevious: boolean;
}

export interface EventListQueryParams {
  limit: number;
  cursor?: string;
  sort: '-startAt';
}
