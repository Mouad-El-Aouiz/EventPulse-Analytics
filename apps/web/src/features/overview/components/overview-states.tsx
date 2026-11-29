import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SectionErrorProps {
  title: string;
  message: string;
  isRetrying?: boolean;
  onRetry: () => void;
  className?: string;
}

export function SectionError({
  title,
  message,
  isRetrying = false,
  onRetry,
  className,
}: SectionErrorProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-xl border border-danger-border bg-danger-soft p-5 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
        <div>
          <p className="text-sm font-semibold text-danger">{title}</p>
          <p className="mt-1 text-sm leading-5 text-danger">{message}</p>
        </div>
      </div>
      <button
        type="button"
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-danger-border bg-card px-4 text-sm font-medium text-danger shadow-sm transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isRetrying}
        onClick={onRetry}
      >
        <RefreshCw
          aria-hidden="true"
          className={cn('size-4', isRetrying && 'animate-spin motion-reduce:animate-none')}
        />
        {isRetrying ? 'Nouvel essai…' : 'Réessayer'}
      </button>
    </div>
  );
}

interface EmptySectionProps {
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptySection({ title, description, action, compact = false }: EmptySectionProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background px-5 text-center',
        compact ? 'py-8' : 'py-12',
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox aria-hidden="true" className="size-5" strokeWidth={1.5} />
      </span>
      <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-md text-sm leading-5 text-muted-foreground">{description}</p>
      {action === undefined ? null : <div className="mt-4">{action}</div>}
    </div>
  );
}

function SkeletonBlock({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'block animate-pulse rounded-md bg-neutral-200 motion-reduce:animate-none',
        className,
      )}
    />
  );
}

export function KpiGridSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-busy="true"
      aria-label="Chargement des indicateurs"
    >
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <SkeletonBlock className="h-4 w-28" />
              <SkeletonBlock className="mt-2 h-3 w-full max-w-44" />
            </div>
            <SkeletonBlock className="size-9 rounded-lg" />
          </div>
          <SkeletonBlock className="mt-6 h-8 w-24" />
          <SkeletonBlock className="mt-4 h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function ChartsSkeleton() {
  return (
    <div
      className="grid gap-4 xl:grid-cols-2"
      aria-busy="true"
      aria-label="Chargement des graphiques"
    >
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="mt-2 h-3 w-64 max-w-full" />
          <SkeletonBlock className="mt-6 h-64 w-full rounded-lg" />
          <SkeletonBlock className="mt-4 h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function EventsTableSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Chargement des événements">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="grid grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))] gap-4">
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-20" />
          <SkeletonBlock className="h-4 w-32" />
        </div>
      ))}
    </div>
  );
}
