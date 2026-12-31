import { Building2, CalendarDays, Layers3, RefreshCw } from 'lucide-react';
import { useSessionStore } from '@/stores/session.store';
import { cn } from '@/lib/utils';
import { ROLE_LABELS } from '../utils/overview-format';

interface OverviewPageHeadingProps {
  periodLabel: string;
  periodRange: string | null;
  timezone: string | null;
  includedEventCount: number | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function OverviewPageHeading({
  periodLabel,
  periodRange,
  timezone,
  includedEventCount,
  isRefreshing,
  onRefresh,
}: OverviewPageHeadingProps) {
  const activeOrganization = useSessionStore((state) => state.activeOrganization);

  if (activeOrganization === null) {
    return null;
  }

  return (
    <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-caption uppercase tracking-wider text-muted-foreground">
          Organisation / Vue d’ensemble
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          Tableau de bord
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Synthèse des performances de l’organisation active. Les indicateurs sont calculés par
          l’API sur la période sélectionnée.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:items-end">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-sm">
            <Building2 aria-hidden="true" className="size-4 text-muted-foreground" />
            {activeOrganization.name}
            <span className="rounded-sm bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
              {ROLE_LABELS[activeOrganization.role]}
            </span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-sm">
            <CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />
            {periodLabel}
          </span>
          {includedEventCount === null ? null : (
            <span className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-sm">
              <Layers3 aria-hidden="true" className="size-4 text-muted-foreground" />
              {includedEventCount} événement{includedEventCount === 1 ? '' : 's'} inclus
            </span>
          )}
          <button
            type="button"
            disabled={isRefreshing}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border-strong bg-card px-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            onClick={onRefresh}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-4', isRefreshing && 'animate-spin motion-reduce:animate-none')}
            />
            {isRefreshing ? 'Actualisation…' : 'Actualiser'}
          </button>
        </div>

        <p className="text-xs leading-5 text-muted-foreground">
          {periodRange === null ? 'Période en cours de chargement' : periodRange}
          {timezone === null ? null : ` · fuseau ${timezone}`}
        </p>
      </div>
    </section>
  );
}
