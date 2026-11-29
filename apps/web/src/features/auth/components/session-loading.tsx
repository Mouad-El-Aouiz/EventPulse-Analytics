import { Activity, Loader2 } from 'lucide-react';

interface SessionLoadingProps {
  message?: string;
}

export function SessionLoading({
  message = 'Vérification de votre session…',
}: SessionLoadingProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-card p-8 text-center shadow-sm"
        role="status"
        aria-live="polite"
      >
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </span>
        <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    </main>
  );
}
