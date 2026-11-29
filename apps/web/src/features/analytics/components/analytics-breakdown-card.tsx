import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { KpiResult } from '@/features/overview/overview.types';
import { EmptySection } from '@/features/overview/components/overview-states';
import {
  formatNumber,
  formatPercent,
  getKpiReasonLabel,
} from '@/features/overview/utils/overview-format';

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--card)',
  borderColor: 'var(--border)',
  borderRadius: '0.5rem',
  color: 'var(--foreground)',
  fontSize: '12px',
} as const;

interface BreakdownRow {
  key: string;
  label: string;
  count: number;
  percent: number | null;
}

export function AnalyticsBreakdownCard({
  kpi,
  title,
  description,
  metric,
}: {
  kpi: KpiResult | undefined;
  title: string;
  description: string;
  metric: 'count' | 'percent';
}) {
  const rows: BreakdownRow[] =
    kpi === undefined || kpi.status === 'N_A' || kpi.breakdown === undefined
      ? []
      : kpi.breakdown.map((item) => ({
          key: item.key,
          label: item.label,
          count: item.count,
          percent: item.percent,
        }));
  const chartRows = rows.filter((row) =>
    metric === 'count' ? row.count >= 0 : row.percent !== null,
  );

  if (rows.length === 0 || chartRows.length === 0) {
    return (
      <article className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        <div className="mt-5">
          <EmptySection
            compact
            title="Aucune répartition disponible"
            description={
              kpi?.status === 'N_A'
                ? getKpiReasonLabel(kpi.reason)
                : 'L’API n’a retourné aucune valeur exploitable pour cette répartition.'
            }
          />
        </div>
      </article>
    );
  }

  const summary = rows
    .map((row) =>
      metric === 'count'
        ? `${row.label} : ${formatNumber(row.count)}`
        : `${row.label} : ${row.percent === null ? 'N/A' : formatPercent(row.percent)}`,
    )
    .join(' ; ');

  return (
    <article className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
      <figure className="mt-5">
        <figcaption className="sr-only">{summary}</figcaption>
        <div aria-hidden="true" className="h-72 w-full">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 600, height: 288 }}
          >
            <BarChart
              data={chartRows}
              layout="vertical"
              margin={{ top: 4, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={metric === 'percent'}
                tickFormatter={(value) =>
                  metric === 'percent' ? formatPercent(Number(value)) : formatNumber(Number(value))
                }
                tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--border)' }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={160}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: 'var(--muted)' }}
                formatter={(value) =>
                  metric === 'percent' ? formatPercent(Number(value)) : formatNumber(Number(value))
                }
              />
              <Bar
                dataKey={metric === 'percent' ? 'percent' : 'count'}
                name={metric === 'percent' ? 'Pourcentage' : 'Nombre'}
                fill="var(--chart-1)"
                isAnimationActive={false}
                barSize={20}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>
      <details className="mt-4">
        <summary className="w-fit cursor-pointer rounded-sm text-xs font-medium text-primary hover:text-brand-700 focus-visible:outline-offset-4">
          Afficher les données
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-64 border-collapse text-left text-xs">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Valeur
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Nombre
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Pourcentage
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border/70 last:border-0">
                  <th scope="row" className="py-2 pr-3 font-normal text-foreground">
                    {row.label}
                  </th>
                  <td className="py-2 pr-3 text-right text-foreground tabular-nums">
                    {formatNumber(row.count)}
                  </td>
                  <td className="py-2 text-right text-foreground tabular-nums">
                    {row.percent === null ? 'N/A' : formatPercent(row.percent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}
