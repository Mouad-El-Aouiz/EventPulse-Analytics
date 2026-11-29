import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export function EmptyState({
  title,
  description,
  action,
  icon,
  compact = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background px-5 text-center',
        compact ? 'py-8' : 'py-12',
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon ?? <Inbox aria-hidden="true" className="size-5" strokeWidth={1.5} />}
      </span>
      <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-md text-sm leading-5 text-muted-foreground">{description}</p>
      {action === undefined ? null : <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Chargement impossible',
  message,
  onRetry,
  retrying = false,
  compact = false,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-4 rounded-xl border border-danger-border bg-danger-soft p-5 sm:flex-row sm:items-center sm:justify-between',
        compact && 'p-4',
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
        <div>
          <p className="text-sm font-semibold text-danger">{title}</p>
          <p className="mt-1 text-sm leading-5 text-danger">{message}</p>
        </div>
      </div>
      {onRetry === undefined ? null : (
        <Button
          variant="danger-outline"
          onClick={onRetry}
          loading={retrying}
          icon={<RefreshCw className="size-4" />}
        >
          Réessayer
        </Button>
      )}
    </div>
  );
}

export function PanelSkeleton({
  rows = 6,
  label = 'Chargement des données',
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4">
          <span className="h-4 w-1/3 animate-pulse rounded bg-neutral-200 motion-reduce:animate-none" />
          <span className="h-4 w-1/4 animate-pulse rounded bg-neutral-200 motion-reduce:animate-none" />
          <span className="h-4 w-1/5 animate-pulse rounded bg-neutral-200 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function LoadingLine({ message }: { message: string }) {
  return (
    <p
      className="flex items-center gap-2 text-sm text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
      {message}
    </p>
  );
}
