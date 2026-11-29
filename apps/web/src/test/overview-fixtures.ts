import type { ApiPaginatedResponse } from '@/lib/api/types';
import type {
  AnalyticsResponse,
  EventSummary,
  KpiResult,
} from '@/features/overview/overview.types';

export const OVERVIEW_PERIOD = {
  from: '2026-10-01T00:00:00.000Z',
  to: '2026-11-01T00:00:00.000Z',
};

export const OVERVIEW_KPIS: KpiResult[] = [
  {
    code: 'REG-001',
    name: 'Inscriptions confirmées',
    value: 0,
    unit: 'count',
    status: 'OK',
  },
  {
    code: 'REG-002',
    name: 'Taux de confirmation',
    value: null,
    unit: 'percent',
    status: 'N_A',
    reason: 'ZERO_DENOMINATOR',
  },
  {
    code: 'PAR-001',
    name: 'Participants uniques',
    value: 12,
    unit: 'count',
    status: 'OK',
    comparison: { value: 10, delta: 20, status: 'OK' },
  },
  {
    code: 'REV-003',
    name: 'Revenus bruts',
    value: 1250.5,
    unit: 'EUR',
    status: 'OK',
  },
  {
    code: 'REV-004',
    name: 'Remboursements',
    value: 0,
    unit: 'EUR',
    status: 'OK',
  },
  {
    code: 'REV-005',
    name: 'Revenus nets',
    value: 1250.5,
    unit: 'EUR',
    status: 'OK',
  },
  {
    code: 'EXH-004',
    name: 'Occupation des stands',
    value: 42.5,
    unit: 'percent',
    status: 'OK',
  },
  {
    code: 'CHK-002',
    name: 'Taux de présence',
    value: 88.89,
    unit: 'percent',
    status: 'OK',
  },
];

export const OVERVIEW_RESPONSE: AnalyticsResponse = {
  scope: {
    mode: 'current',
    eventIds: ['event-1', 'event-2'],
    eventType: null,
    timezone: 'Europe/Paris',
  },
  period: OVERVIEW_PERIOD,
  comparisonPeriod: {
    from: '2026-08-31T00:00:00.000Z',
    to: '2026-10-01T00:00:00.000Z',
  },
  kpis: OVERVIEW_KPIS,
};

export const REVENUE_RESPONSE: AnalyticsResponse = {
  scope: OVERVIEW_RESPONSE.scope,
  period: OVERVIEW_PERIOD,
  comparisonPeriod: null,
  kpis: [
    {
      code: 'REV-001',
      name: 'Revenus billets',
      value: 1000,
      unit: 'EUR',
      status: 'OK',
    },
    {
      code: 'REV-002',
      name: 'Revenus stands',
      value: 250.5,
      unit: 'EUR',
      status: 'OK',
    },
    {
      code: 'REV-008',
      name: 'Transactions',
      value: 4,
      unit: 'count',
      status: 'OK',
      breakdown: [
        { key: 'PENDING', label: 'PENDING', count: 1, percent: 25, known: true },
        { key: 'PAID', label: 'PAID', count: 2, percent: 50, known: true },
        { key: 'REFUNDED', label: 'REFUNDED', count: 1, percent: 25, known: true },
      ],
    },
  ],
};

export const EMPTY_REVENUE_RESPONSE: AnalyticsResponse = {
  scope: OVERVIEW_RESPONSE.scope,
  period: OVERVIEW_PERIOD,
  comparisonPeriod: null,
  kpis: [
    {
      code: 'REV-001',
      name: 'Revenus billets',
      value: null,
      unit: 'EUR',
      status: 'N_A',
      reason: 'NO_TRANSACTIONS',
    },
    {
      code: 'REV-002',
      name: 'Revenus stands',
      value: null,
      unit: 'EUR',
      status: 'N_A',
      reason: 'NO_VALUED_RESERVATIONS',
    },
    {
      code: 'REV-008',
      name: 'Transactions',
      value: null,
      unit: 'count',
      status: 'N_A',
      reason: 'NO_TRANSACTIONS',
    },
  ],
};

export const EVENT_ONE: EventSummary = {
  id: 'event-1',
  name: 'Salon Alpha',
  type: 'TRADE_SHOW',
  status: 'PUBLISHED',
  startAt: '2026-10-12T08:00:00.000Z',
  endAt: '2026-10-14T17:00:00.000Z',
  timezone: 'Europe/Paris',
  location: 'Paris',
};

export const EVENT_TWO: EventSummary = {
  id: 'event-2',
  name: 'Atelier Beta',
  type: 'WORKSHOP',
  status: 'DRAFT',
  startAt: '2026-09-02T09:00:00.000Z',
  endAt: '2026-09-02T12:00:00.000Z',
  timezone: 'Europe/Paris',
  location: null,
};

export const EVENTS_RESPONSE: ApiPaginatedResponse<EventSummary> = {
  data: [EVENT_ONE, EVENT_TWO],
  meta: { limit: 6, hasMore: false, nextCursor: null },
};

export const EVENTS_MORE_RESPONSE: ApiPaginatedResponse<EventSummary> = {
  data: [EVENT_TWO],
  meta: { limit: 6, hasMore: true, nextCursor: 'event-2' },
};
