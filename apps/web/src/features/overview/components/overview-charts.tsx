import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReactNode } from 'react';
import type { AnalyticsResponse, KpiBreakdownItem, KpiResult } from '../overview.types';
import {
  TRANSACTION_STATUS_LABELS,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  getKpiReasonLabel,
} from '../utils/overview-format';
import { ChartsSkeleton, EmptySection, SectionError } from './overview-states';

interface OverviewChartsProps {
  data: AnalyticsResponse | undefined;
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  isRetrying: boolean;
  onRetry: () => void;
}

interface RevenueTypeRow {
  key: 'ticket' | 'booth';
  label: string;
  value: number | null;
  reason: string | null;
}

interface TransactionRow {
  key: string;
  label: string;
  count: number;
}

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--card)',
  borderColor: 'var(--border)',
  borderRadius: '0.5rem',
  color: 'var(--foreground)',
  fontSize: '12px',
} as const;

function findKpi(kpis: KpiResult[], code: KpiResult['code']): KpiResult | undefined {
  return kpis.find((kpi) => kpi.code === code);
}

function toRevenueRows(kpis: KpiResult[]): RevenueTypeRow[] {
  const rows: Array<{ key: 'ticket' | 'booth'; label: string; code: 'REV-001' | 'REV-002' }> = [
    { key: 'ticket', label: 'Billets', code: 'REV-001' },
    { key: 'booth', label: 'Stands', code: 'REV-002' },
  ];

  return rows.map((row) => {
    const kpi = findKpi(kpis, row.code);

    if (kpi === undefined || kpi.status === 'N_A' || kpi.value === null) {
      return {
        key: row.key,
        label: row.label,
        value: null,
        reason: getKpiReasonLabel(kpi?.reason),
      };
    }

    return { key: row.key, label: row.label, value: kpi.value, reason: null };
  });
}

function toTransactionRows(kpi: KpiResult | undefined): TransactionRow[] {
  if (kpi === undefined || kpi.status === 'N_A' || kpi.breakdown === undefined) {
    return [];
  }

  return kpi.breakdown.map((item: KpiBreakdownItem) => ({
    key: item.key,
    label: TRANSACTION_STATUS_LABELS[item.key] ?? item.label,
    count: item.count,
  }));
}

function ChartTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: [string, string];
  rows: Array<{ key: string; label: string; value: string }>;
}) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-56 border-collapse text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              {headers[0]}
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              {headers[1]}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-border/70 last:border-0">
              <th scope="row" className="py-2 pr-3 font-normal text-foreground">
                {row.label}
              </th>
              <td className="py-2 text-right font-medium text-foreground tabular-nums">
                {row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartCard({
  title,
  description,
  summary,
  chart,
  table,
}: {
  title: string;
  description: string;
  summary: string;
  chart: ReactNode;
  table: ReactNode;
}) {
  return (
    <article className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
      <figure className="mt-5">
        <figcaption className="sr-only">{summary}</figcaption>
        <div aria-hidden="true" className="h-64 w-full">
          {chart}
        </div>
      </figure>
      <details className="mt-4">
        <summary className="w-fit cursor-pointer rounded-sm text-xs font-medium text-primary hover:text-brand-700 focus-visible:outline-offset-4">
          Afficher les données
        </summary>
        {table}
      </details>
    </article>
  );
}

export function OverviewCharts({
  data,
  isPending,
  isError,
  errorMessage,
  isRetrying,
  onRetry,
}: OverviewChartsProps) {
  if (isError) {
    return (
      <SectionError
        title="Graphiques indisponibles"
        message={errorMessage}
        isRetrying={isRetrying}
        onRetry={onRetry}
      />
    );
  }

  if (isPending || data === undefined) {
    return <ChartsSkeleton />;
  }

  const revenueRows = toRevenueRows(data.kpis);
  const revenueChartRows = revenueRows.filter(
    (row): row is RevenueTypeRow & { value: number } => row.value !== null,
  );
  const transactionKpi = findKpi(data.kpis, 'REV-008');
  const transactionRows = toTransactionRows(transactionKpi);
  const revenueSummary = revenueRows
    .map((row) => `${row.label} : ${row.value === null ? 'N/A' : formatCurrency(row.value)}`)
    .join(' ; ');
  const transactionSummary =
    transactionRows.length === 0
      ? 'Aucune transaction sur la période.'
      : transactionRows.map((row) => `${row.label} : ${formatNumber(row.count)}`).join(' ; ');

  return (
    <section aria-labelledby="overview-charts-title" className="grid gap-4 xl:grid-cols-2">
      <h2 id="overview-charts-title" className="sr-only">
        Répartitions analytiques
      </h2>

      {revenueChartRows.length === 0 ? (
        <article className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-semibold text-foreground">Revenus bruts par type</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Montants encaissés sur la période.
          </p>
          <div className="mt-5">
            <EmptySection
              compact
              title="Aucune donnée de revenus"
              description="Aucun revenu billets ou stands n’est disponible sur cette période."
            />
          </div>
        </article>
      ) : (
        <ChartCard
          title="Revenus bruts par type"
          description="Montants encaissés sur la période, fournis séparément par l’API."
          summary={`Revenus bruts par type. ${revenueSummary}.`}
          chart={
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 600, height: 256 }}
            >
              <BarChart data={revenueChartRows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border)' }}
                />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: 'var(--muted)' }}
                  formatter={(value) => formatCurrency(Number(value))}
                />
                <Bar dataKey="value" name="Revenus bruts" isAnimationActive={false}>
                  {revenueChartRows.map((row, index) => (
                    <Cell key={row.key} fill={index === 0 ? 'var(--chart-1)' : 'var(--chart-2)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          }
          table={
            <ChartTable
              caption="Revenus bruts par type"
              headers={['Type', 'Montant brut']}
              rows={revenueRows.map((row) => ({
                key: row.key,
                label: row.label,
                value:
                  row.value === null
                    ? `N/A — ${row.reason ?? 'Donnée indisponible'}`
                    : formatCurrency(row.value),
              }))}
            />
          }
        />
      )}

      {transactionRows.length === 0 ? (
        <article className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-semibold text-foreground">Transactions par statut</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Répartition des transactions sur la période.
          </p>
          <div className="mt-5">
            <EmptySection
              compact
              title="Aucune transaction"
              description={
                transactionKpi?.status === 'N_A'
                  ? getKpiReasonLabel(transactionKpi.reason)
                  : 'Aucune transaction n’est disponible sur cette période.'
              }
            />
          </div>
        </article>
      ) : (
        <ChartCard
          title="Transactions par statut"
          description="Nombre de transactions par statut sur la période. Les montants ne sont pas additionnés comme un revenu."
          summary={`Transactions par statut. ${transactionSummary}.`}
          chart={
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 600, height: 256 }}
            >
              <BarChart
                data={transactionRows}
                layout="vertical"
                margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
              >
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border)' }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: 'var(--muted)' }}
                  formatter={(value) => formatNumber(Number(value))}
                />
                <Bar
                  dataKey="count"
                  name="Transactions"
                  fill="var(--chart-1)"
                  isAnimationActive={false}
                  barSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          }
          table={
            <ChartTable
              caption="Transactions par statut"
              headers={['Statut', 'Transactions']}
              rows={transactionRows.map((row) => ({
                key: row.key,
                label: row.label,
                value: formatNumber(row.count),
              }))}
            />
          }
        />
      )}
    </section>
  );
}
