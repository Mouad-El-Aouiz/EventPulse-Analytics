export const KPI_CODES = [
  'REG-001',
  'REG-002',
  'PAR-001',
  'PAR-002',
  'CHK-001',
  'CHK-002',
  'CHK-003',
  'CHK-004',
  'CHK-005',
  'REV-001',
  'REV-002',
  'REV-003',
  'REV-004',
  'REV-005',
  'REV-006',
  'REV-007',
  'REV-008',
  'EXH-001',
  'EXH-002',
  'EXH-003',
  'EXH-004',
  'AUD-001',
  'AUD-002',
  'AUD-003',
] as const;

export type KpiCode = (typeof KPI_CODES)[number];

export type KpiUnit = 'count' | 'percent' | 'EUR';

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

export interface KpiDefinition {
  code: KpiCode;
  name: string;
  unit: KpiUnit;
  family: KpiFamily;
  scopeKind: KpiScopeKind;
  dateField: KpiDateField;
  naReasons: readonly NaReason[];
}

// Strict transcription of KPI_DEFINITIONS.md v1.0 — 24 codes, no variant.
export const KPI_CATALOG: readonly KpiDefinition[] = [
  {
    code: 'REG-001',
    name: 'Confirmed Registrations',
    unit: 'count',
    family: 'registrations',
    scopeKind: 'organization',
    dateField: 'registered_at',
    naReasons: ['NO_DATA'],
  },
  {
    code: 'REG-002',
    name: 'Registration Confirmation Rate',
    unit: 'percent',
    family: 'registrations',
    scopeKind: 'organization',
    dateField: 'registered_at',
    naReasons: ['ZERO_DENOMINATOR'],
  },
  {
    code: 'PAR-001',
    name: 'Unique Participants',
    unit: 'count',
    family: 'registrations',
    scopeKind: 'organization',
    dateField: 'registered_at',
    naReasons: ['NO_DATA'],
  },
  {
    code: 'PAR-002',
    name: 'Returning Attendee Rate',
    unit: 'percent',
    family: 'attendance',
    scopeKind: 'organization',
    dateField: 'cohort',
    naReasons: ['NO_ATTENDEES'],
  },
  {
    code: 'CHK-001',
    name: 'Valid Check-ins',
    unit: 'count',
    family: 'attendance',
    scopeKind: 'organization',
    dateField: 'checked_in_at',
    naReasons: ['NO_CHECKINS'],
  },
  {
    code: 'CHK-002',
    name: 'Attendance Rate',
    unit: 'percent',
    family: 'attendance',
    scopeKind: 'event_scoped',
    dateField: 'cohort',
    naReasons: ['NO_CONFIRMED_REGISTRATIONS'],
  },
  {
    code: 'CHK-003',
    name: 'No-Show Rate',
    unit: 'percent',
    family: 'attendance',
    scopeKind: 'event_scoped',
    dateField: 'cohort',
    naReasons: ['NO_CONFIRMED_REGISTRATIONS'],
  },
  {
    code: 'CHK-004',
    name: 'Invalid Check-ins',
    unit: 'count',
    family: 'attendance',
    scopeKind: 'organization',
    dateField: 'checked_in_at',
    naReasons: ['NO_CHECKINS'],
  },
  {
    code: 'CHK-005',
    name: 'Unique Attendees',
    unit: 'count',
    family: 'attendance',
    scopeKind: 'organization',
    dateField: 'checked_in_at',
    naReasons: ['NO_CHECKINS'],
  },
  {
    code: 'REV-001',
    name: 'Ticket Revenue',
    unit: 'EUR',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'paid_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'REV-002',
    name: 'Booth Revenue',
    unit: 'EUR',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'paid_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'REV-003',
    name: 'Gross Revenue',
    unit: 'EUR',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'paid_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'REV-004',
    name: 'Total Refunds',
    unit: 'EUR',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'refunded_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'REV-005',
    name: 'Net Revenue',
    unit: 'EUR',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'paid_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'REV-006',
    name: 'Paid Tickets',
    unit: 'count',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'paid_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'REV-007',
    name: 'Average Ticket Value',
    unit: 'EUR',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'paid_at',
    naReasons: ['ZERO_DENOMINATOR'],
  },
  {
    code: 'REV-008',
    name: 'Transactions by Status',
    unit: 'count',
    family: 'revenue',
    scopeKind: 'organization',
    dateField: 'created_at',
    naReasons: ['NO_TRANSACTIONS'],
  },
  {
    code: 'EXH-001',
    name: 'Total Exhibitors',
    unit: 'count',
    family: 'exhibitors',
    scopeKind: 'snapshot',
    dateField: 'reserved_at',
    naReasons: ['NO_BOOTHS'],
  },
  {
    code: 'EXH-002',
    name: 'Stands Booked',
    unit: 'count',
    family: 'exhibitors',
    scopeKind: 'snapshot',
    dateField: 'reserved_at',
    naReasons: ['NO_BOOTHS'],
  },
  {
    code: 'EXH-003',
    name: 'Stand Booking Value',
    unit: 'EUR',
    family: 'exhibitors',
    scopeKind: 'snapshot',
    dateField: 'reserved_at',
    naReasons: ['NO_VALUED_RESERVATIONS'],
  },
  {
    code: 'EXH-004',
    name: 'Stand Occupancy Rate',
    unit: 'percent',
    family: 'exhibitors',
    scopeKind: 'snapshot',
    dateField: 'snapshot',
    naReasons: ['ZERO_DENOMINATOR'],
  },
  {
    code: 'AUD-001',
    name: 'Demographic Distribution',
    unit: 'percent',
    family: 'audience',
    scopeKind: 'distribution',
    dateField: 'registered_at',
    naReasons: ['NO_KNOWN_VALUES'],
  },
  {
    code: 'AUD-002',
    name: 'Geographic Distribution',
    unit: 'percent',
    family: 'audience',
    scopeKind: 'distribution',
    dateField: 'registered_at',
    naReasons: ['NO_KNOWN_VALUES'],
  },
  {
    code: 'AUD-003',
    name: 'Registration Source Distribution',
    unit: 'percent',
    family: 'audience',
    scopeKind: 'distribution',
    dateField: 'registered_at',
    naReasons: ['NO_KNOWN_VALUES'],
  },
];

export const KPI_DEFINITIONS_BY_CODE: ReadonlyMap<KpiCode, KpiDefinition> = new Map(
  KPI_CATALOG.map((definition) => [definition.code, definition]),
);

export function isKpiCode(value: string): value is KpiCode {
  return KPI_DEFINITIONS_BY_CODE.has(value as KpiCode);
}
