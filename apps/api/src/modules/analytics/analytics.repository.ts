import { Prisma, type EventStatus, type PrismaClient } from '@prisma/client';
import type {
  AnalyticsMetrics,
  AnalyticsPeriod,
  AttendanceMetrics,
  AudienceMetrics,
  DistributionBucket,
  ExhibitorMetrics,
  GeoLevel,
  RegistrationMetrics,
  ResolvedScope,
  RevenueMetrics,
  TransactionStatusBucket,
} from './analytics.types.js';

export interface MetricsOptions {
  geoLevel: GeoLevel;
  referenceDate: Date;
  scopeStart: Date;
  priorStatuses: readonly EventStatus[];
  includeAudience: boolean;
}

interface RegistrationRow {
  total: number;
  confirmed: number;
  pending: number;
  eligible: number;
  uniqueParticipants: number;
}

interface AttendanceTotalsRow {
  totalCheckIns: number;
  validCheckIns: number;
  invalidCheckIns: number;
  uniqueAttendees: number;
}

interface CohortRow {
  confirmedPairs: number;
  attendedPairs: number;
}

interface ReturningRow {
  attendees: number;
  returning: number;
}

interface ReasonRow {
  reason: string | null;
  count: number;
}

interface RevenueRow {
  totalTransactions: number;
  ticketTransactions: number;
  boothTransactions: number;
  paidTicketCount: number;
  ticketRevenue: number;
  boothRevenue: number;
}

interface RefundRow {
  total: number;
  count: number;
}

interface StatusRow {
  status: string;
  count: number;
  amount: number;
}

interface ExhibitorRow {
  totalBooths: number;
  unavailableBooths: number;
  distinctExhibitors: number;
  distinctStands: number;
  periodActiveReservations: number;
  periodValuedReservations: number;
  periodValuedSum: number;
  activeReservations: number;
}

interface AudienceRow {
  ageBand: string;
  genderKey: string;
  count: number;
}

interface BucketRow {
  key: string;
  count: number;
}

function uuidList(ids: readonly string[]): Prisma.Sql {
  return Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));
}

function statusList(statuses: readonly EventStatus[]): Prisma.Sql {
  return Prisma.join(statuses.map((status) => Prisma.sql`${status}`));
}

function dateRange(column: Prisma.Sql, period: AnalyticsPeriod | null): Prisma.Sql {
  if (period === null) {
    return Prisma.empty;
  }

  return Prisma.sql`AND ${column} >= ${period.from} AND ${column} < ${period.to}`;
}

export class AnalyticsRepository {
  constructor(private readonly client: PrismaClient) {}

  async collect(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
    options: MetricsOptions,
  ): Promise<AnalyticsMetrics> {
    if (scope.eventIds.length === 0) {
      return emptyMetrics();
    }

    const [registrations, attendance, revenue, exhibitors, audience] = await Promise.all([
      this.registrations(scope, period),
      this.attendance(scope, period, options),
      this.revenue(scope, period),
      this.exhibitors(scope, period),
      options.includeAudience ? this.audience(scope, period, options) : Promise.resolve(null),
    ]);

    return { registrations, attendance, revenue, exhibitors, audience };
  }

  private async registrations(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
  ): Promise<RegistrationMetrics> {
    const rows = await this.client.$queryRaw<RegistrationRow[]>(Prisma.sql`
      SELECT
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE status = 'CONFIRMED')::int AS "confirmed",
        COUNT(*) FILTER (WHERE status = 'PENDING')::int AS "pending",
        COUNT(*) FILTER (WHERE status <> 'CANCELLED')::int AS "eligible",
        COUNT(DISTINCT participant_id) FILTER (WHERE status <> 'CANCELLED')::int AS "uniqueParticipants"
      FROM registrations
      WHERE organization_id = ${scope.principal.organizationId}::uuid
        AND deleted_at IS NULL
        AND event_id IN (${uuidList(scope.eventIds)})
        ${dateRange(Prisma.raw('registered_at'), period)}
    `);

    return rows[0] ?? emptyRegistrations();
  }

  private async attendance(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
    options: MetricsOptions,
  ): Promise<AttendanceMetrics> {
    const [totals, reasons, cohort, returning] = await Promise.all([
      this.client.$queryRaw<AttendanceTotalsRow[]>(Prisma.sql`
        SELECT
          COUNT(*)::int AS "totalCheckIns",
          COUNT(*) FILTER (WHERE status = 'VALID')::int AS "validCheckIns",
          COUNT(*) FILTER (WHERE status = 'INVALID')::int AS "invalidCheckIns",
          COUNT(DISTINCT participant_id)
            FILTER (WHERE status = 'VALID' AND participant_id IS NOT NULL)::int AS "uniqueAttendees"
        FROM check_ins
        WHERE organization_id = ${scope.principal.organizationId}::uuid
          AND event_id IN (${uuidList(scope.eventIds)})
          ${dateRange(Prisma.raw('checked_in_at'), period)}
      `),
      this.client.$queryRaw<ReasonRow[]>(Prisma.sql`
        SELECT reason::text AS "reason", COUNT(*)::int AS "count"
        FROM check_ins
        WHERE organization_id = ${scope.principal.organizationId}::uuid
          AND status = 'INVALID'
          AND event_id IN (${uuidList(scope.eventIds)})
          ${dateRange(Prisma.raw('checked_in_at'), period)}
        GROUP BY reason
      `),
      this.client.$queryRaw<CohortRow[]>(Prisma.sql`
        SELECT
          (
            SELECT COUNT(*)::int FROM (
              SELECT DISTINCT event_id, participant_id
              FROM registrations
              WHERE organization_id = ${scope.principal.organizationId}::uuid
                AND deleted_at IS NULL
                AND status = 'CONFIRMED'
                AND event_id IN (${uuidList(scope.eventIds)})
            ) confirmed
          ) AS "confirmedPairs",
          (
            SELECT COUNT(*)::int FROM (
              SELECT DISTINCT event_id, participant_id
              FROM check_ins
              WHERE organization_id = ${scope.principal.organizationId}::uuid
                AND status = 'VALID'
                AND participant_id IS NOT NULL
                AND event_id IN (${uuidList(scope.eventIds)})
            ) attended
          ) AS "attendedPairs"
      `),
      this.returning(scope, period, options),
    ]);

    const totalsRow = totals[0] ?? {
      totalCheckIns: 0,
      validCheckIns: 0,
      invalidCheckIns: 0,
      uniqueAttendees: 0,
    };
    const cohortRow = cohort[0] ?? { confirmedPairs: 0, attendedPairs: 0 };

    return {
      totalCheckIns: totalsRow.totalCheckIns,
      validCheckIns: totalsRow.validCheckIns,
      invalidCheckIns: totalsRow.invalidCheckIns,
      uniqueAttendees: totalsRow.uniqueAttendees,
      confirmedPairs: cohortRow.confirmedPairs,
      attendedPairs: cohortRow.attendedPairs,
      invalidByReason: reasons.map((row) => ({
        key: row.reason ?? 'UNKNOWN',
        count: row.count,
      })),
      returningAttendees: returning.returning,
    };
  }

  private async returning(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
    options: MetricsOptions,
  ): Promise<ReturningRow> {
    const membershipCondition =
      scope.principal.role === 'EVENT_MANAGER'
        ? Prisma.sql`AND e.manager_membership_id = ${scope.principal.membershipId}::uuid`
        : Prisma.empty;

    const rows = await this.client.$queryRaw<ReturningRow[]>(Prisma.sql`
      WITH attendees AS (
        SELECT DISTINCT participant_id
        FROM check_ins
        WHERE organization_id = ${scope.principal.organizationId}::uuid
          AND status = 'VALID'
          AND participant_id IS NOT NULL
          AND event_id IN (${uuidList(scope.eventIds)})
          ${dateRange(Prisma.raw('checked_in_at'), period)}
      )
      SELECT
        COUNT(*)::int AS "attendees",
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1
            FROM check_ins prior
            JOIN events e
              ON e.id = prior.event_id
             AND e.organization_id = prior.organization_id
            WHERE prior.organization_id = ${scope.principal.organizationId}::uuid
              AND prior.participant_id = attendees.participant_id
              AND prior.status = 'VALID'
              AND prior.checked_in_at < ${options.scopeStart}
              AND prior.event_id IS NOT NULL
              AND NOT (prior.event_id IN (${uuidList(scope.eventIds)}))
              AND e.deleted_at IS NULL
              AND e.status::text IN (${statusList(options.priorStatuses)})
              ${membershipCondition}
          )
        )::int AS "returning"
      FROM attendees
    `);

    return rows[0] ?? { attendees: 0, returning: 0 };
  }

  private async revenue(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
  ): Promise<RevenueMetrics> {
    const paidInPeriod =
      period === null
        ? Prisma.sql`paid_at IS NOT NULL`
        : Prisma.sql`paid_at IS NOT NULL AND paid_at >= ${period.from} AND paid_at < ${period.to}`;

    const [revenueRows, refundRows, statusRows] = await Promise.all([
      this.client.$queryRaw<RevenueRow[]>(Prisma.sql`
        SELECT
          COUNT(*)::int AS "totalTransactions",
          COUNT(*) FILTER (WHERE type = 'TICKET')::int AS "ticketTransactions",
          COUNT(*) FILTER (WHERE type = 'BOOTH')::int AS "boothTransactions",
          COUNT(*) FILTER (WHERE type = 'TICKET' AND ${paidInPeriod})::int AS "paidTicketCount",
          COALESCE(
            SUM(amount) FILTER (WHERE type = 'TICKET' AND ${paidInPeriod}),
            0
          )::float8 AS "ticketRevenue",
          COALESCE(
            SUM(amount) FILTER (WHERE type = 'BOOTH' AND ${paidInPeriod}),
            0
          )::float8 AS "boothRevenue"
        FROM transactions
        WHERE organization_id = ${scope.principal.organizationId}::uuid
          AND event_id IN (${uuidList(scope.eventIds)})
      `),
      this.client.$queryRaw<RefundRow[]>(Prisma.sql`
        SELECT
          COALESCE(SUM(r.amount), 0)::float8 AS "total",
          COUNT(*)::int AS "count"
        FROM refunds r
        JOIN transactions t
          ON t.id = r.transaction_id
         AND t.organization_id = r.organization_id
        WHERE r.organization_id = ${scope.principal.organizationId}::uuid
          AND t.event_id IN (${uuidList(scope.eventIds)})
          ${dateRange(Prisma.raw('r.refunded_at'), period)}
      `),
      this.client.$queryRaw<StatusRow[]>(Prisma.sql`
        SELECT status::text AS "status", COUNT(*)::int AS "count", COALESCE(SUM(amount), 0)::float8 AS "amount"
        FROM transactions
        WHERE organization_id = ${scope.principal.organizationId}::uuid
          AND event_id IN (${uuidList(scope.eventIds)})
          ${dateRange(Prisma.raw('created_at'), period)}
        GROUP BY status
      `),
    ]);

    const revenueRow = revenueRows[0] ?? {
      totalTransactions: 0,
      ticketTransactions: 0,
      boothTransactions: 0,
      paidTicketCount: 0,
      ticketRevenue: 0,
      boothRevenue: 0,
    };
    const refundRow = refundRows[0] ?? { total: 0, count: 0 };
    const statusBreakdown: TransactionStatusBucket[] = statusRows.map((row) => ({
      status: row.status,
      count: row.count,
      amount: row.amount,
    }));

    return {
      totalTransactions: revenueRow.totalTransactions,
      ticketTransactions: revenueRow.ticketTransactions,
      boothTransactions: revenueRow.boothTransactions,
      paidTicketCount: revenueRow.paidTicketCount,
      ticketRevenue: revenueRow.ticketRevenue,
      boothRevenue: revenueRow.boothRevenue,
      refundsTotal: refundRow.total,
      refundsCount: refundRow.count,
      periodTransactions: statusBreakdown.reduce((sum, row) => sum + row.count, 0),
      statusBreakdown,
    };
  }

  private async exhibitors(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
  ): Promise<ExhibitorMetrics> {
    const reservedRange = dateRange(Prisma.raw('reserved_at'), period);
    const org = Prisma.sql`${scope.principal.organizationId}::uuid`;
    const ids = uuidList(scope.eventIds);

    const rows = await this.client.$queryRaw<ExhibitorRow[]>(Prisma.sql`
      SELECT
        (
          SELECT COUNT(*)::int FROM booths
          WHERE organization_id = ${org}
            AND deleted_at IS NULL
            AND event_id IN (${ids})
        ) AS "totalBooths",
        (
          SELECT COUNT(*)::int FROM booths
          WHERE organization_id = ${org}
            AND deleted_at IS NULL
            AND status = 'UNAVAILABLE'
            AND event_id IN (${ids})
        ) AS "unavailableBooths",
        (
          SELECT COUNT(DISTINCT exhibitor_id)::int FROM booth_reservations
          WHERE organization_id = ${org}
            AND status = 'ACTIVE'
            AND event_id IN (${ids})
            ${reservedRange}
        ) AS "distinctExhibitors",
        (
          SELECT COUNT(DISTINCT booth_id)::int FROM booth_reservations
          WHERE organization_id = ${org}
            AND status = 'ACTIVE'
            AND event_id IN (${ids})
            ${reservedRange}
        ) AS "distinctStands",
        (
          SELECT COUNT(*)::int FROM booth_reservations
          WHERE organization_id = ${org}
            AND status = 'ACTIVE'
            AND event_id IN (${ids})
            ${reservedRange}
        ) AS "periodActiveReservations",
        (
          SELECT COUNT(*)::int FROM booth_reservations
          WHERE organization_id = ${org}
            AND status = 'ACTIVE'
            AND price_amount IS NOT NULL
            AND event_id IN (${ids})
            ${reservedRange}
        ) AS "periodValuedReservations",
        (
          SELECT COALESCE(SUM(price_amount), 0)::float8 FROM booth_reservations
          WHERE organization_id = ${org}
            AND status = 'ACTIVE'
            AND price_amount IS NOT NULL
            AND event_id IN (${ids})
            ${reservedRange}
        ) AS "periodValuedSum",
        (
          SELECT COUNT(*)::int FROM booth_reservations
          WHERE organization_id = ${org}
            AND status = 'ACTIVE'
            AND event_id IN (${ids})
        ) AS "activeReservations"
    `);

    return (
      rows[0] ?? {
        totalBooths: 0,
        unavailableBooths: 0,
        distinctExhibitors: 0,
        distinctStands: 0,
        periodActiveReservations: 0,
        periodValuedReservations: 0,
        periodValuedSum: 0,
        activeReservations: 0,
      }
    );
  }

  private async audience(
    scope: ResolvedScope,
    period: AnalyticsPeriod | null,
    options: MetricsOptions,
  ): Promise<AudienceMetrics> {
    const org = Prisma.sql`${scope.principal.organizationId}::uuid`;
    const ids = uuidList(scope.eventIds);
    const registeredRange = dateRange(Prisma.raw('r.registered_at'), period);
    const baseCte = Prisma.sql`
      WITH base AS (
        SELECT DISTINCT COALESCE(p.merged_into_participant_id, p.id) AS identity_id
        FROM registrations r
        JOIN participants p ON p.id = r.participant_id
        WHERE r.organization_id = ${org}
          AND r.deleted_at IS NULL
          AND r.status <> 'CANCELLED'
          AND r.event_id IN (${ids})
          ${registeredRange}
          AND p.deleted_at IS NULL
      ),
      known AS (
        SELECT s.birth_year, s.gender, s.country, s.region, s.city
        FROM participants s
        JOIN base b ON b.identity_id = s.id
        WHERE s.organization_id = ${org}
          AND s.deleted_at IS NULL
      )
    `;

    const [demographics, geography, sources] = await Promise.all([
      this.client.$queryRaw<AudienceRow[]>(Prisma.sql`
        ${baseCte}
        SELECT
          CASE
            WHEN birth_year IS NULL THEN 'UNKNOWN'
            WHEN (EXTRACT(YEAR FROM ${options.referenceDate}::timestamptz)::int - birth_year) < 18 THEN '<18'
            WHEN (EXTRACT(YEAR FROM ${options.referenceDate}::timestamptz)::int - birth_year) <= 24 THEN '18-24'
            WHEN (EXTRACT(YEAR FROM ${options.referenceDate}::timestamptz)::int - birth_year) <= 34 THEN '25-34'
            WHEN (EXTRACT(YEAR FROM ${options.referenceDate}::timestamptz)::int - birth_year) <= 44 THEN '35-44'
            WHEN (EXTRACT(YEAR FROM ${options.referenceDate}::timestamptz)::int - birth_year) <= 54 THEN '45-54'
            WHEN (EXTRACT(YEAR FROM ${options.referenceDate}::timestamptz)::int - birth_year) <= 64 THEN '55-64'
            ELSE '65+'
          END AS "ageBand",
          CASE
            WHEN gender IS NULL OR gender = 'UNKNOWN' THEN 'UNKNOWN'
            ELSE gender::text
          END AS "genderKey",
          COUNT(*)::int AS "count"
        FROM known
        GROUP BY 1, 2
      `),
      this.client.$queryRaw<BucketRow[]>(Prisma.sql`
        ${baseCte}
        SELECT ${geographyExpression(options.geoLevel)} AS "key", COUNT(*)::int AS "count"
        FROM known
        GROUP BY 1
      `),
      this.client.$queryRaw<BucketRow[]>(Prisma.sql`
        SELECT COALESCE(source::text, 'UNKNOWN') AS "key", COUNT(*)::int AS "count"
        FROM registrations r
        WHERE r.organization_id = ${org}
          AND r.deleted_at IS NULL
          AND r.status <> 'CANCELLED'
          AND r.event_id IN (${ids})
          ${registeredRange}
        GROUP BY 1
      `),
    ]);

    const age = new Map<string, number>();
    const gender = new Map<string, number>();
    let knownAge = 0;
    let knownGender = 0;

    for (const row of demographics) {
      age.set(row.ageBand, (age.get(row.ageBand) ?? 0) + row.count);
      gender.set(row.genderKey, (gender.get(row.genderKey) ?? 0) + row.count);

      if (row.ageBand !== 'UNKNOWN') {
        knownAge += row.count;
      }

      if (row.genderKey !== 'UNKNOWN') {
        knownGender += row.count;
      }
    }

    const geographyBuckets = geography.map((row) => ({ key: row.key, count: row.count }));
    const knownGeography = geographyBuckets
      .filter((bucket) => bucket.key !== 'UNKNOWN')
      .reduce((sum, bucket) => sum + bucket.count, 0);
    const sourcesBuckets = sources.map((row) => ({ key: row.key, count: row.count }));
    const unknownRegistrations =
      sourcesBuckets.find((bucket) => bucket.key === 'UNKNOWN')?.count ?? 0;
    const totalRegistrations = sourcesBuckets.reduce((sum, bucket) => sum + bucket.count, 0);

    return {
      age: toBuckets(age),
      gender: toBuckets(gender),
      knownAge,
      knownGender,
      geography: geographyBuckets,
      knownGeography,
      sources: sourcesBuckets,
      knownRegistrations: totalRegistrations - unknownRegistrations,
      unknownRegistrations,
      totalRegistrations,
    };
  }
}

function geographyExpression(level: GeoLevel): Prisma.Sql {
  switch (level) {
    case 'country':
      return Prisma.sql`COALESCE(NULLIF(UPPER(TRIM(country)), ''), 'UNKNOWN')`;
    case 'region':
      return Prisma.sql`COALESCE(NULLIF(TRIM(region), ''), 'UNKNOWN')`;
    case 'city':
      return Prisma.sql`COALESCE(NULLIF(TRIM(city), ''), 'UNKNOWN')`;
  }
}

function toBuckets(values: ReadonlyMap<string, number>): DistributionBucket[] {
  return [...values.entries()].map(([key, count]) => ({ key, count }));
}

function emptyRegistrations(): RegistrationMetrics {
  return { total: 0, confirmed: 0, pending: 0, eligible: 0, uniqueParticipants: 0 };
}

export function emptyMetrics(): AnalyticsMetrics {
  return {
    registrations: emptyRegistrations(),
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
