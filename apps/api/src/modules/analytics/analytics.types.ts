import type { EventStatus, EventType, Role } from '@prisma/client';
import type { KpiCode, KpiUnit, NaReason } from './kpi-catalog.js';

export type AnalyticsMode = 'current' | 'historical' | 'dedicated';

export type GeoLevel = 'country' | 'region' | 'city';

export const GEO_LEVELS = ['country', 'region', 'city'] as const;

export interface AnalyticsPeriod {
  from: Date;
  to: Date;
}

export interface AnalyticsPrincipal {
  organizationId: string;
  membershipId: string;
  role: Role;
}

export interface ScopeEvent {
  id: string;
  name: string;
  status: EventStatus;
  startAt: Date;
  timezone: string;
  type: EventType;
  managerMembershipId: string | null;
}

export interface ResolvedScope {
  principal: AnalyticsPrincipal;
  mode: AnalyticsMode;
  events: ScopeEvent[];
  eventIds: string[];
  eventType: EventType | null;
  timezone: string;
}

export interface AnalyticsRequest {
  eventIds?: readonly string[];
  eventType?: EventType;
  mode?: AnalyticsMode;
  eventStatuses?: readonly EventStatus[];
  from?: Date;
  to?: Date;
  comparePrevious?: boolean;
  geoLevel?: GeoLevel;
}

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
  mode: AnalyticsMode;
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

export interface EventAnalyticsResponse extends AnalyticsResponse {
  event: {
    id: string;
    name: string;
    status: EventStatus;
    startAt: string;
    timezone: string;
  };
}

export interface ComparisonEventResult {
  event: {
    id: string;
    name: string;
    status: EventStatus;
    startAt: string;
    timezone: string;
  };
  kpis: KpiResult[];
}

export interface ComparisonResponse extends AnalyticsResponse {
  events: ComparisonEventResult[];
}

export interface DistributionBucket {
  key: string;
  count: number;
}

export interface RegistrationMetrics {
  total: number;
  confirmed: number;
  pending: number;
  eligible: number;
  uniqueParticipants: number;
}

export interface AttendanceMetrics {
  totalCheckIns: number;
  validCheckIns: number;
  invalidCheckIns: number;
  uniqueAttendees: number;
  confirmedPairs: number;
  attendedPairs: number;
  invalidByReason: DistributionBucket[];
  returningAttendees: number;
}

export interface TransactionStatusBucket {
  status: string;
  count: number;
  amount: number;
}

export interface RevenueMetrics {
  totalTransactions: number;
  ticketTransactions: number;
  boothTransactions: number;
  paidTicketCount: number;
  ticketRevenue: number;
  boothRevenue: number;
  refundsTotal: number;
  refundsCount: number;
  periodTransactions: number;
  statusBreakdown: TransactionStatusBucket[];
}

export interface ExhibitorMetrics {
  totalBooths: number;
  unavailableBooths: number;
  activeReservations: number;
  periodActiveReservations: number;
  periodValuedReservations: number;
  periodValuedSum: number;
  distinctExhibitors: number;
  distinctStands: number;
}

export interface AudienceMetrics {
  age: DistributionBucket[];
  gender: DistributionBucket[];
  knownAge: number;
  knownGender: number;
  geography: DistributionBucket[];
  knownGeography: number;
  sources: DistributionBucket[];
  knownRegistrations: number;
  unknownRegistrations: number;
  totalRegistrations: number;
}

export interface AnalyticsMetrics {
  registrations: RegistrationMetrics;
  attendance: AttendanceMetrics;
  revenue: RevenueMetrics;
  exhibitors: ExhibitorMetrics;
  audience: AudienceMetrics | null;
}
