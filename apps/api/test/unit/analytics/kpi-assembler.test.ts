import { describe, expect, it } from 'vitest';
import type {
  AnalyticsMetrics,
  KpiResult,
} from '../../../src/modules/analytics/analytics.types.js';
import {
  assembleKpi,
  assembleKpis,
  attachComparison,
} from '../../../src/modules/analytics/kpi-assembler.js';
import type { KpiCode } from '../../../src/modules/analytics/kpi-catalog.js';

function metrics(overrides: Partial<AnalyticsMetrics> = {}): AnalyticsMetrics {
  const base: AnalyticsMetrics = {
    registrations: {
      total: 10,
      confirmed: 8,
      pending: 2,
      eligible: 9,
      uniqueParticipants: 7,
    },
    attendance: {
      totalCheckIns: 10,
      validCheckIns: 7,
      invalidCheckIns: 3,
      uniqueAttendees: 6,
      confirmedPairs: 8,
      attendedPairs: 6,
      invalidByReason: [
        { key: 'DUPLICATE', count: 2 },
        { key: 'OUTSIDE_WINDOW', count: 1 },
      ],
      returningAttendees: 3,
    },
    revenue: {
      totalTransactions: 5,
      ticketTransactions: 3,
      boothTransactions: 2,
      paidTicketCount: 4,
      ticketRevenue: 100.126,
      boothRevenue: 50.004,
      refundsTotal: 5.556,
      refundsCount: 2,
      periodTransactions: 5,
      statusBreakdown: [
        { status: 'PAID', count: 3, amount: 150.13 },
        { status: 'PENDING', count: 2, amount: 0 },
      ],
    },
    exhibitors: {
      totalBooths: 10,
      unavailableBooths: 2,
      activeReservations: 6,
      periodActiveReservations: 5,
      periodValuedReservations: 4,
      periodValuedSum: 1234.567,
      distinctExhibitors: 3,
      distinctStands: 6,
    },
    audience: {
      age: [
        { key: '18-24', count: 2 },
        { key: '25-34', count: 2 },
        { key: 'UNKNOWN', count: 1 },
      ],
      gender: [
        { key: 'FEMALE', count: 3 },
        { key: 'MALE', count: 1 },
        { key: 'UNKNOWN', count: 1 },
      ],
      knownAge: 4,
      knownGender: 4,
      geography: [
        { key: 'FR', count: 3 },
        { key: 'UNKNOWN', count: 1 },
      ],
      knownGeography: 3,
      sources: [
        { key: 'IMPORT', count: 3 },
        { key: 'MANUAL', count: 1 },
        { key: 'UNKNOWN', count: 1 },
      ],
      knownRegistrations: 4,
      unknownRegistrations: 1,
      totalRegistrations: 5,
    },
  };

  return { ...base, ...overrides };
}

function emptyMetrics(): AnalyticsMetrics {
  return {
    registrations: { total: 0, confirmed: 0, pending: 0, eligible: 0, uniqueParticipants: 0 },
    attendance: {
      totalCheckIns: 0,
      validCheckIns: 0,
      invalidCheckIns: 0,
      uniqueAttendees: 0,
      confirmedPairs: 0,
      attendedPairs: 0,
      invalidByReason: [],
      returningAttendees: 0,
    },
    revenue: {
      totalTransactions: 0,
      ticketTransactions: 0,
      boothTransactions: 0,
      paidTicketCount: 0,
      ticketRevenue: 0,
      boothRevenue: 0,
      refundsTotal: 0,
      refundsCount: 0,
      periodTransactions: 0,
      statusBreakdown: [],
    },
    exhibitors: {
      totalBooths: 0,
      unavailableBooths: 0,
      activeReservations: 0,
      periodActiveReservations: 0,
      periodValuedReservations: 0,
      periodValuedSum: 0,
      distinctExhibitors: 0,
      distinctStands: 0,
    },
    audience: null,
  };
}

function valueOf(code: KpiCode, data: AnalyticsMetrics): KpiResult {
  return assembleKpi(code, data);
}

describe('KPI formulas', () => {
  const data = metrics();

  it('computes registration KPIs from the documented fields', () => {
    expect(valueOf('REG-001', data)).toMatchObject({ value: 8, unit: 'count', status: 'OK' });
    expect(valueOf('REG-002', data)).toMatchObject({ value: 80, unit: 'percent' });
    expect(valueOf('PAR-001', data)).toMatchObject({ value: 7, unit: 'count' });
    expect(valueOf('PAR-002', data)).toMatchObject({ value: 50, unit: 'percent' });
  });

  it('computes attendance KPIs without double counting', () => {
    expect(valueOf('CHK-001', data)).toMatchObject({ value: 7 });
    expect(valueOf('CHK-002', data)).toMatchObject({ value: 75 });
    expect(valueOf('CHK-003', data)).toMatchObject({ value: 25 });
    expect(valueOf('CHK-004', data)).toMatchObject({ value: 3 });
    expect(valueOf('CHK-005', data)).toMatchObject({ value: 6 });
  });

  it('always exposes the eight documented invalid check-in reasons', () => {
    const kpi = valueOf('CHK-004', data);
    const breakdown = kpi.breakdown ?? [];

    expect(breakdown).toHaveLength(8);
    expect(breakdown.map((item) => item.key)).toEqual([
      'OUTSIDE_WINDOW',
      'DUPLICATE',
      'REGISTRATION_CANCELLED',
      'REGISTRATION_NOT_CONFIRMED',
      'REGISTRATION_NOT_FOUND',
      'PARTICIPANT_NOT_FOUND',
      'EVENT_NOT_FOUND',
      'EVENT_CANCELLED',
    ]);
    expect(breakdown.find((item) => item.key === 'DUPLICATE')?.count).toBe(2);
    expect(breakdown.find((item) => item.key === 'EVENT_CANCELLED')?.count).toBe(0);
  });

  it('rounds only the final monetary results to two decimals', () => {
    expect(valueOf('REV-001', data)).toMatchObject({ value: 100.13, unit: 'EUR' });
    expect(valueOf('REV-002', data)).toMatchObject({ value: 50, unit: 'EUR' });
    expect(valueOf('REV-003', data)).toMatchObject({ value: 150.13 });
    expect(valueOf('REV-004', data)).toMatchObject({ value: 5.56 });
    expect(valueOf('REV-005', data)).toMatchObject({ value: 144.57 });
    expect(valueOf('REV-006', data)).toMatchObject({ value: 4, unit: 'count' });
    expect(valueOf('REV-007', data)).toMatchObject({ value: 25.03 });
  });

  it('breaks revenue down over the six transaction statuses', () => {
    const kpi = valueOf('REV-008', data);
    const breakdown = kpi.breakdown ?? [];

    expect(kpi.value).toBe(5);
    expect(breakdown.map((item) => item.key)).toEqual([
      'PENDING',
      'PAID',
      'FAILED',
      'CANCELLED',
      'PARTIALLY_REFUNDED',
      'REFUNDED',
    ]);
    expect(breakdown.find((item) => item.key === 'PAID')).toMatchObject({
      count: 3,
      amount: 150.13,
    });
    expect(breakdown.find((item) => item.key === 'REFUNDED')).toMatchObject({
      count: 0,
      amount: 0,
    });
  });

  it('computes exhibitor KPIs and exposes EXH-003 coverage', () => {
    expect(valueOf('EXH-001', data)).toMatchObject({ value: 3 });
    expect(valueOf('EXH-002', data)).toMatchObject({ value: 6 });
    expect(valueOf('EXH-003', data)).toMatchObject({
      value: 1234.57,
      coverage: { valued: 4, total: 5 },
    });
    expect(valueOf('EXH-004', data)).toMatchObject({ value: 75 });
  });

  it('returns distribution breakdowns instead of a single value', () => {
    const demographics = valueOf('AUD-001', data);
    const geography = valueOf('AUD-002', data);
    const sources = valueOf('AUD-003', data);

    expect(demographics).toMatchObject({ value: null, status: 'OK', unit: 'percent' });
    // Seven age bands + UNKNOWN, four genders + UNKNOWN.
    expect(demographics.breakdown).toHaveLength(13);
    expect(demographics.breakdown?.find((item) => item.key === 'age:18-24')).toMatchObject({
      count: 2,
      percent: 50,
      known: true,
    });
    expect(demographics.breakdown?.find((item) => item.key === 'age:UNKNOWN')).toMatchObject({
      count: 1,
      percent: null,
      known: false,
    });
    expect(demographics.breakdown?.find((item) => item.key === 'gender:FEMALE')).toMatchObject({
      count: 3,
      percent: 75,
    });

    expect(geography.breakdown).toHaveLength(2);
    expect(geography.breakdown?.[0]).toMatchObject({
      key: 'geo:FR',
      count: 3,
      percent: 100,
      known: true,
    });
    expect(geography.breakdown?.[1]).toMatchObject({ known: false, percent: null });

    expect(sources.breakdown).toHaveLength(6);
    expect(sources.breakdown?.find((item) => item.key === 'source:IMPORT')).toMatchObject({
      count: 3,
      percent: 75,
      known: true,
    });
    expect(sources.breakdown?.find((item) => item.key === 'source:PARTNER')).toMatchObject({
      count: 0,
      percent: 0,
    });
    expect(sources.breakdown?.find((item) => item.key === 'source:UNKNOWN')).toMatchObject({
      count: 1,
      percent: null,
      known: false,
    });
  });
});

describe('AUD-003 source distribution', () => {
  it('computes known-source percentages over known registrations and reports UNKNOWN', () => {
    const base = metrics().audience!;
    const kpi = valueOf(
      'AUD-003',
      metrics({
        audience: {
          ...base,
          sources: [
            { key: 'MANUAL', count: 30 },
            { key: 'IMPORT', count: 25 },
            { key: 'INGESTION_API', count: 15 },
            { key: 'PARTNER', count: 10 },
            { key: 'OTHER', count: 10 },
            { key: 'UNKNOWN', count: 10 },
          ],
          knownRegistrations: 90,
          unknownRegistrations: 10,
          totalRegistrations: 100,
        },
      }),
    );
    const breakdown = new Map((kpi.breakdown ?? []).map((item) => [item.key, item]));

    expect(kpi).toMatchObject({ status: 'OK', value: null, unit: 'percent' });
    expect(breakdown.get('source:MANUAL')).toMatchObject({ count: 30, percent: 33.33 });
    expect(breakdown.get('source:IMPORT')).toMatchObject({ count: 25, percent: 27.78 });
    expect(breakdown.get('source:INGESTION_API')).toMatchObject({ count: 15, percent: 16.67 });
    expect(breakdown.get('source:PARTNER')).toMatchObject({ count: 10, percent: 11.11 });
    expect(breakdown.get('source:OTHER')).toMatchObject({ count: 10, percent: 11.11 });
    expect(breakdown.get('source:UNKNOWN')).toMatchObject({
      count: 10,
      percent: null,
      known: false,
    });
  });

  it('returns N/A when every registration has an unknown source', () => {
    const base = metrics().audience!;
    const kpi = valueOf(
      'AUD-003',
      metrics({
        audience: {
          ...base,
          sources: [{ key: 'UNKNOWN', count: 10 }],
          knownRegistrations: 0,
          unknownRegistrations: 10,
          totalRegistrations: 10,
        },
      }),
    );

    expect(kpi).toMatchObject({
      status: 'N_A',
      value: null,
      reason: 'NO_KNOWN_VALUES',
    });
  });

  it('keeps the UNKNOWN bucket with a null percent when no source is unknown', () => {
    const base = metrics().audience!;
    const kpi = valueOf(
      'AUD-003',
      metrics({
        audience: {
          ...base,
          sources: [{ key: 'MANUAL', count: 10 }],
          knownRegistrations: 10,
          unknownRegistrations: 0,
          totalRegistrations: 10,
        },
      }),
    );
    const unknown = kpi.breakdown?.find((item) => item.key === 'source:UNKNOWN');
    const manual = kpi.breakdown?.find((item) => item.key === 'source:MANUAL');

    expect(unknown).toMatchObject({ count: 0, percent: null, known: false });
    expect(manual).toMatchObject({ count: 10, percent: 100, known: true });
  });
});

describe('KPI N/A semantics', () => {
  it('returns N/A with the documented reason instead of zero when there is no data', () => {
    const empty = emptyMetrics();

    const expectations: Array<[KpiCode, string]> = [
      ['REG-001', 'NO_DATA'],
      ['REG-002', 'ZERO_DENOMINATOR'],
      ['PAR-001', 'NO_DATA'],
      ['PAR-002', 'NO_ATTENDEES'],
      ['CHK-001', 'NO_CHECKINS'],
      ['CHK-002', 'NO_CONFIRMED_REGISTRATIONS'],
      ['CHK-003', 'NO_CONFIRMED_REGISTRATIONS'],
      ['CHK-004', 'NO_CHECKINS'],
      ['CHK-005', 'NO_CHECKINS'],
      ['REV-001', 'NO_TRANSACTIONS'],
      ['REV-002', 'NO_TRANSACTIONS'],
      ['REV-007', 'ZERO_DENOMINATOR'],
      ['REV-008', 'NO_TRANSACTIONS'],
      ['EXH-001', 'NO_BOOTHS'],
      ['EXH-002', 'NO_BOOTHS'],
      ['EXH-003', 'NO_VALUED_RESERVATIONS'],
      ['EXH-004', 'ZERO_DENOMINATOR'],
      ['AUD-001', 'NO_KNOWN_VALUES'],
      ['AUD-002', 'NO_KNOWN_VALUES'],
      ['AUD-003', 'NO_KNOWN_VALUES'],
    ];

    for (const [code, reason] of expectations) {
      expect(valueOf(code, empty)).toMatchObject({
        code,
        value: null,
        status: 'N_A',
        reason,
      });
    }
  });

  it('distinguishes a real zero from an undefined KPI', () => {
    const zeroConfirmed = metrics({
      registrations: { total: 1, confirmed: 0, pending: 0, eligible: 1, uniqueParticipants: 1 },
    });

    expect(valueOf('REG-001', zeroConfirmed)).toMatchObject({ value: 0, status: 'OK' });
    expect(valueOf('REG-002', zeroConfirmed)).toMatchObject({
      value: null,
      status: 'N_A',
      reason: 'ZERO_DENOMINATOR',
    });
  });

  it('returns AUD-001 as OK when only one demographic dimension is known', () => {
    const partial = metrics({
      audience: {
        ...metrics().audience!,
        knownAge: 0,
        age: [{ key: 'UNKNOWN', count: 4 }],
      },
    });

    const kpi = valueOf('AUD-001', partial);

    expect(kpi).toMatchObject({ status: 'OK', value: null });
    expect(kpi.breakdown?.filter((item) => item.dimension === 'age' && item.known)).toHaveLength(7);
    expect(kpi.breakdown?.find((item) => item.key === 'age:18-24')).toMatchObject({
      count: 0,
      percent: null,
    });
  });

  it('keeps N/A for EXH-003 when reservations exist without a value', () => {
    const noValue = metrics({
      exhibitors: {
        ...metrics().exhibitors,
        periodValuedReservations: 0,
        periodValuedSum: 0,
      },
    });

    expect(valueOf('EXH-003', noValue)).toMatchObject({
      value: null,
      status: 'N_A',
      reason: 'NO_VALUED_RESERVATIONS',
    });
  });

  it('assembles a requested list in order', () => {
    const codes: KpiCode[] = ['CHK-001', 'REG-001', 'REV-003'];
    const results = assembleKpis(codes, metrics());

    expect(results.map((result) => result.code)).toEqual(codes);
    expect(results.every((result) => result.status === 'OK')).toBe(true);
  });
});

describe('KPI comparison', () => {
  it('computes a percentage delta rounded to two decimals', () => {
    const current: KpiResult[] = [
      { code: 'REG-001', name: 'Confirmed Registrations', value: 120, unit: 'count', status: 'OK' },
    ];
    const previous: KpiResult[] = [
      { code: 'REG-001', name: 'Confirmed Registrations', value: 100, unit: 'count', status: 'OK' },
    ];

    expect(attachComparison(current, previous)[0]?.comparison).toEqual({
      value: 100,
      delta: 20,
      status: 'OK',
    });
  });

  it('returns a null delta when the previous value is zero or N/A', () => {
    const zero = attachComparison(
      [{ code: 'REG-001', name: 'Confirmed Registrations', value: 5, unit: 'count', status: 'OK' }],
      [{ code: 'REG-001', name: 'Confirmed Registrations', value: 0, unit: 'count', status: 'OK' }],
    )[0];
    const unavailable = attachComparison(
      [{ code: 'REG-001', name: 'Confirmed Registrations', value: 5, unit: 'count', status: 'OK' }],
      [
        {
          code: 'REG-001',
          name: 'Confirmed Registrations',
          value: null,
          unit: 'count',
          status: 'N_A',
          reason: 'NO_DATA',
        },
      ],
    )[0];

    expect(zero?.comparison).toEqual({ value: 0, delta: null, status: 'OK' });
    expect(unavailable?.comparison).toEqual({ value: null, delta: null, status: 'N_A' });
  });

  it('does not attach comparisons to distribution breakdowns', () => {
    const distribution = valueOf('AUD-003', metrics());
    const result = attachComparison([distribution], [{ ...distribution, value: null }])[0];

    expect(result?.comparison).toBeUndefined();
  });
});
