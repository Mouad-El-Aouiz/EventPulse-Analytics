import { Link } from 'react-router-dom';
import { LockKeyhole, SearchX } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section className="flex min-h-[60vh] items-center justify-center py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <SearchX aria-hidden="true" className="size-5" />
        </span>
        <p className="mt-4 text-caption uppercase tracking-wider text-muted-foreground">404</p>
        <h1 className="mt-1 text-xl font-semibold text-foreground">Page introuvable</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          La page demandée n’existe pas ou n’est plus disponible.
        </p>
        <Link
          to="/overview"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand-700"
        >
          Retour au tableau de bord
        </Link>
      </div>
    </section>
  );
}

export function ForbiddenPage({ capabilityLabel }: { capabilityLabel?: string }) {
  return (
    <section className="flex min-h-[60vh] items-center justify-center py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-warning-soft text-warning">
          <LockKeyhole aria-hidden="true" className="size-5" />
        </span>
        <p className="mt-4 text-caption uppercase tracking-wider text-muted-foreground">403</p>
        <h1 className="mt-1 text-xl font-semibold text-foreground">Accès non autorisé</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Votre rôle dans l’organisation active ne permet pas d’accéder
          {capabilityLabel === undefined ? ' à cette page' : ` à ${capabilityLabel}`}. Contactez un
          administrateur si vous pensez qu’il s’agit d’une erreur.
        </p>
        <Link
          to="/overview"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand-700"
        >
          Retour au tableau de bord
        </Link>
      </div>
    </section>
  );
}
