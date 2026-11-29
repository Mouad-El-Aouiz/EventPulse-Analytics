import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KpiResult } from '../overview.types';
import {
  formatComparisonDelta,
  formatComparisonPrevious,
  formatKpiValue,
  formatPercent,
  getKpiPresentation,
  getKpiReasonLabel,
} from '../utils/overview-format';

interface KpiCardProps {
  kpi: KpiResult;
}

function ComparisonFooter({ kpi }: KpiCardProps) {
  const comparison = kpi.comparison;

  if (comparison === undefined) {
    return null;
  }

  const delta = comparison.delta;
  const trend = delta === null ? 'unknown' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'stable';
  const DeltaIcon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus;
  const direction = trend === 'up' ? 'En hausse' : trend === 'down' ? 'En baisse' : 'Stable';
  const tone =
    trend === 'up' ? 'text-success' : trend === 'down' ? 'text-danger' : 'text-muted-foreground';

  return (
    <div className="mt-auto border-t border-border pt-3">
      <p className="text-xs leading-5 text-muted-foreground">
        Période précédente :{' '}
        <span className="font-medium text-foreground">
          {formatComparisonPrevious(comparison, kpi.unit)}
        </span>
      </p>
      <p
        className={cn('mt-1 flex items-center gap-1 text-xs font-medium', tone)}
        title="Variation relative calculée par l’API entre les deux périodes."
      >
        <DeltaIcon aria-hidden="true" className="size-3.5" />
        {delta === null ? (
          formatComparisonDelta(delta)
        ) : delta === 0 ? (
          'Stable'
        ) : (
          <>
            {direction} de {formatPercent(Math.abs(delta))}
            <span className="sr-only"> par rapport à la période précédente</span>
          </>
        )}
      </p>
    </div>
  );
}

export function KpiCard({ kpi }: KpiCardProps) {
  const presentation = getKpiPresentation(kpi);
  const Icon = presentation.icon;
  const unavailable = kpi.status === 'N_A' || kpi.value === null;
  const value = formatKpiValue(kpi);

  return (
    <article className="flex min-h-44 flex-col rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">{presentation.label}</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{presentation.description}</p>
        </div>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Icon aria-hidden="true" className="size-4" strokeWidth={1.5} />
        </span>
      </div>

      <div className="mt-5">
        {unavailable ? (
          <p className="flex items-baseline gap-2 text-2xl font-semibold tracking-tight text-muted-foreground">
            <span title={getKpiReasonLabel(kpi.reason)}>N/A</span>
          </p>
        ) : (
          <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        )}
        {unavailable ? (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {getKpiReasonLabel(kpi.reason)}
          </p>
        ) : null}
      </div>

      <ComparisonFooter kpi={kpi} />
    </article>
  );
}
