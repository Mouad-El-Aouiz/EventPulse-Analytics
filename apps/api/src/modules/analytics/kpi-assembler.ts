import { KPI_DEFINITIONS_BY_CODE, type KpiCode, type NaReason } from './kpi-catalog.js';
import type {
  AnalyticsMetrics,
  KpiBreakdownItem,
  KpiComparison,
  KpiResult,
} from './analytics.types.js';

const AGE_BANDS = ['<18', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'] as const;
const GENDERS = ['FEMALE', 'MALE', 'NON_BINARY', 'UNDISCLOSED'] as const;
const CHECK_IN_REASONS = [
  'OUTSIDE_WINDOW',
  'DUPLICATE',
  'REGISTRATION_CANCELLED',
  'REGISTRATION_NOT_CONFIRMED',
  'REGISTRATION_NOT_FOUND',
  'PARTICIPANT_NOT_FOUND',
  'EVENT_NOT_FOUND',
  'EVENT_CANCELLED',
] as const;
const TRANSACTION_STATUSES = [
  'PENDING',
  'PAID',
  'FAILED',
  'CANCELLED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;
const REGISTRATION_SOURCES = ['MANUAL', 'IMPORT', 'INGESTION_API', 'PARTNER', 'OTHER'] as const;
const SOURCE_BUCKETS = [...REGISTRATION_SOURCES, 'UNKNOWN'] as const;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function percent(numerator: number, denominator: number): number {
  return round2((numerator / denominator) * 100);
}

function ok(
  code: KpiCode,
  value: number | null,
  unit: KpiResult['unit'],
  extra: Partial<KpiResult> = {},
): KpiResult {
  const definition = KPI_DEFINITIONS_BY_CODE.get(code);

  if (definition === undefined) {
    throw new Error(`Unknown KPI code: ${code}`);
  }

  return {
    code,
    name: definition.name,
    value,
    unit,
    status: 'OK',
    ...extra,
  };
}

function na(code: KpiCode, reason: NaReason): KpiResult {
  const definition = KPI_DEFINITIONS_BY_CODE.get(code);

  if (definition === undefined) {
    throw new Error(`Unknown KPI code: ${code}`);
  }

  return {
    code,
    name: definition.name,
    value: null,
    unit: definition.unit,
    status: 'N_A',
    reason,
  };
}

export function assembleKpis(codes: readonly KpiCode[], metrics: AnalyticsMetrics): KpiResult[] {
  return codes.map((code) => assembleKpi(code, metrics));
}

export function assembleKpi(code: KpiCode, metrics: AnalyticsMetrics): KpiResult {
  const { registrations, attendance, revenue, exhibitors, audience } = metrics;

  switch (code) {
    case 'REG-001':
      return registrations.total === 0
        ? na(code, 'NO_DATA')
        : ok(code, registrations.confirmed, 'count');

    case 'REG-002': {
      const denominator = registrations.pending + registrations.confirmed;
      return denominator === 0
        ? na(code, 'ZERO_DENOMINATOR')
        : ok(code, percent(registrations.confirmed, denominator), 'percent');
    }

    case 'PAR-001':
      return registrations.total === 0
        ? na(code, 'NO_DATA')
        : ok(code, registrations.uniqueParticipants, 'count');

    case 'PAR-002':
      return attendance.uniqueAttendees === 0
        ? na(code, 'NO_ATTENDEES')
        : ok(code, percent(attendance.returningAttendees, attendance.uniqueAttendees), 'percent');

    case 'CHK-001':
      return attendance.totalCheckIns === 0
        ? na(code, 'NO_CHECKINS')
        : ok(code, attendance.validCheckIns, 'count');

    case 'CHK-002':
      return attendance.confirmedPairs === 0
        ? na(code, 'NO_CONFIRMED_REGISTRATIONS')
        : ok(code, percent(attendance.attendedPairs, attendance.confirmedPairs), 'percent');

    case 'CHK-003':
      return attendance.confirmedPairs === 0
        ? na(code, 'NO_CONFIRMED_REGISTRATIONS')
        : ok(
            code,
            percent(
              attendance.confirmedPairs - attendance.attendedPairs,
              attendance.confirmedPairs,
            ),
            'percent',
          );

    case 'CHK-004':
      return attendance.totalCheckIns === 0
        ? na(code, 'NO_CHECKINS')
        : ok(code, attendance.invalidCheckIns, 'count', {
            breakdown: reasonBreakdown(attendance.invalidByReason),
          });

    case 'CHK-005':
      return attendance.totalCheckIns === 0
        ? na(code, 'NO_CHECKINS')
        : ok(code, attendance.uniqueAttendees, 'count');

    case 'REV-001':
      return revenue.ticketTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(code, round2(revenue.ticketRevenue), 'EUR');

    case 'REV-002':
      return revenue.boothTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(code, round2(revenue.boothRevenue), 'EUR');

    case 'REV-003':
      return revenue.totalTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(code, round2(revenue.ticketRevenue + revenue.boothRevenue), 'EUR');

    case 'REV-004':
      return revenue.totalTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(code, round2(revenue.refundsTotal), 'EUR');

    case 'REV-005':
      return revenue.totalTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(
            code,
            round2(revenue.ticketRevenue + revenue.boothRevenue - revenue.refundsTotal),
            'EUR',
          );

    case 'REV-006':
      return revenue.ticketTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(code, revenue.paidTicketCount, 'count');

    case 'REV-007':
      return revenue.paidTicketCount === 0
        ? na(code, 'ZERO_DENOMINATOR')
        : ok(code, round2(revenue.ticketRevenue / revenue.paidTicketCount), 'EUR');

    case 'REV-008':
      return revenue.periodTransactions === 0
        ? na(code, 'NO_TRANSACTIONS')
        : ok(code, revenue.periodTransactions, 'count', {
            breakdown: transactionBreakdown(revenue.statusBreakdown),
          });

    case 'EXH-001':
      return exhibitors.totalBooths === 0
        ? na(code, 'NO_BOOTHS')
        : ok(code, exhibitors.distinctExhibitors, 'count');

    case 'EXH-002':
      return exhibitors.totalBooths === 0
        ? na(code, 'NO_BOOTHS')
        : ok(code, exhibitors.distinctStands, 'count');

    case 'EXH-003':
      return exhibitors.periodValuedReservations === 0
        ? na(code, 'NO_VALUED_RESERVATIONS')
        : ok(code, round2(exhibitors.periodValuedSum), 'EUR', {
            coverage: {
              valued: exhibitors.periodValuedReservations,
              total: exhibitors.periodActiveReservations,
            },
          });

    case 'EXH-004': {
      const reservable = exhibitors.totalBooths - exhibitors.unavailableBooths;

      return reservable === 0
        ? na(code, 'ZERO_DENOMINATOR')
        : ok(code, percent(exhibitors.activeReservations, reservable), 'percent');
    }

    case 'AUD-001': {
      if (audience === null || (audience.knownAge === 0 && audience.knownGender === 0)) {
        return na(code, 'NO_KNOWN_VALUES');
      }

      return ok(code, null, 'percent', {
        breakdown: demographicBreakdown(audience),
      });
    }

    case 'AUD-002': {
      if (audience === null || audience.knownGeography === 0) {
        return na(code, 'NO_KNOWN_VALUES');
      }

      return ok(code, null, 'percent', {
        breakdown: geographyBreakdown(audience),
      });
    }

    case 'AUD-003': {
      if (audience === null || audience.knownRegistrations === 0) {
        return na(code, 'NO_KNOWN_VALUES');
      }

      return ok(code, null, 'percent', {
        breakdown: sourceBreakdown(audience),
      });
    }
  }
}

function reasonBreakdown(reasons: readonly { key: string; count: number }[]): KpiBreakdownItem[] {
  const counts = new Map(reasons.map((reason) => [reason.key, reason.count]));

  return CHECK_IN_REASONS.map((reason) => ({
    key: reason,
    label: reason,
    count: counts.get(reason) ?? 0,
    percent: null,
    known: true,
  }));
}

function transactionBreakdown(
  rows: readonly { status: string; count: number; amount: number }[],
): KpiBreakdownItem[] {
  const counts = new Map(rows.map((row) => [row.status, row]));

  return TRANSACTION_STATUSES.map((status) => {
    const row = counts.get(status);

    return {
      key: status,
      label: status,
      count: row?.count ?? 0,
      amount: round2(row?.amount ?? 0),
      percent: null,
      known: true,
    };
  });
}

function demographicBreakdown(audience: AnalyticsMetrics['audience']): KpiBreakdownItem[] {
  if (audience === null) {
    return [];
  }

  const ageCounts = new Map(audience.age.map((bucket) => [bucket.key, bucket.count]));
  const genderCounts = new Map(audience.gender.map((bucket) => [bucket.key, bucket.count]));

  const ageItems: KpiBreakdownItem[] = AGE_BANDS.map((band) => ({
    key: `age:${band}`,
    label: band,
    dimension: 'age',
    count: ageCounts.get(band) ?? 0,
    percent: audience.knownAge === 0 ? null : percent(ageCounts.get(band) ?? 0, audience.knownAge),
    known: true,
  }));

  ageItems.push({
    key: 'age:UNKNOWN',
    label: 'Unknown',
    dimension: 'age',
    count: ageCounts.get('UNKNOWN') ?? 0,
    percent: null,
    known: false,
  });

  const genderItems: KpiBreakdownItem[] = GENDERS.map((gender) => ({
    key: `gender:${gender}`,
    label: gender,
    dimension: 'gender',
    count: genderCounts.get(gender) ?? 0,
    percent:
      audience.knownGender === 0
        ? null
        : percent(genderCounts.get(gender) ?? 0, audience.knownGender),
    known: true,
  }));

  genderItems.push({
    key: 'gender:UNKNOWN',
    label: 'Unknown',
    dimension: 'gender',
    count: genderCounts.get('UNKNOWN') ?? 0,
    percent: null,
    known: false,
  });

  return [...ageItems, ...genderItems];
}

function geographyBreakdown(audience: AnalyticsMetrics['audience']): KpiBreakdownItem[] {
  if (audience === null) {
    return [];
  }

  return audience.geography.map((bucket) => ({
    key: `geo:${bucket.key}`,
    label: bucket.key,
    dimension: 'geography',
    count: bucket.count,
    percent:
      bucket.key === 'UNKNOWN' || audience.knownGeography === 0
        ? null
        : percent(bucket.count, audience.knownGeography),
    known: bucket.key !== 'UNKNOWN',
  }));
}

function sourceBreakdown(audience: AnalyticsMetrics['audience']): KpiBreakdownItem[] {
  if (audience === null) {
    return [];
  }

  const counts = new Map(audience.sources.map((bucket) => [bucket.key, bucket.count]));

  return SOURCE_BUCKETS.map((source) => {
    const unknown = source === 'UNKNOWN';
    const count = unknown ? audience.unknownRegistrations : (counts.get(source) ?? 0);

    return {
      key: `source:${source}`,
      label: source,
      dimension: 'source',
      count,
      percent:
        unknown || audience.knownRegistrations === 0
          ? null
          : percent(count, audience.knownRegistrations),
      known: !unknown,
    };
  });
}

export function attachComparison(
  current: readonly KpiResult[],
  previous: readonly KpiResult[],
): KpiResult[] {
  const previousByCode = new Map(previous.map((result) => [result.code, result]));

  return current.map((result) => {
    if (result.breakdown !== undefined) {
      return result;
    }

    const before = previousByCode.get(result.code);

    if (before === undefined) {
      return result;
    }

    let delta: number | null = null;

    if (
      result.status === 'OK' &&
      before.status === 'OK' &&
      typeof result.value === 'number' &&
      typeof before.value === 'number' &&
      before.value !== 0
    ) {
      delta = round2(((result.value - before.value) / before.value) * 100);
    }

    const comparison: KpiComparison = {
      value: before.value,
      delta,
      status: before.status,
    };

    return { ...result, comparison };
  });
}
