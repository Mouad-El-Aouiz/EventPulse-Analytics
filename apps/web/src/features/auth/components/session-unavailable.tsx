import { AlertCircle, RefreshCw } from 'lucide-react';
import { useSessionStore } from '@/stores/session.store';
import { sessionManager } from '../session/session-manager';

export function SessionUnavailable() {
  const error = useSessionStore((state) => state.error);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div
        className="w-full max-w-md rounded-xl border border-border bg-card p-8 shadow-sm"
        role="alert"
      >
        <span className="flex size-10 items-center justify-center rounded-lg bg-danger-soft text-danger">
          <AlertCircle aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-foreground">Session indisponible</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {error ?? 'La session n’a pas pu être vérifiée.'}
        </p>
        <button
          type="button"
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand-700"
          onClick={() => {
            void sessionManager.retryInitialization();
          }}
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Réessayer
        </button>
      </div>
    </main>
  );
}
