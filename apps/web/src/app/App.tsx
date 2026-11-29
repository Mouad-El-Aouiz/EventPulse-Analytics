import { Activity } from 'lucide-react';
import { Link, Route, Routes } from 'react-router-dom';

const foundations = [
  {
    title: 'Design System',
    description: 'Tokens de couleurs, rayons, typographie et ombres centralisés.',
  },
  {
    title: 'shadcn/ui',
    description: 'Alias TypeScript, Vite et utilitaire cn prêts pour les composants.',
  },
  {
    title: 'React Router',
    description: 'Socle de navigation compatible avec les futures routes métier.',
  },
] as const;

function FoundationPage() {
  return (
    <main className="min-h-dvh px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <header className="flex flex-col gap-5 border-b border-border pb-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </span>
            <div>
              <p className="text-caption uppercase tracking-wider text-muted-foreground">
                EventPulse Analytics
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Fondation frontend
              </h1>
            </div>
          </div>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            L’application React est initialisée avec TypeScript strict, Vite, Tailwind CSS,
            shadcn/ui et React Router. Les prochaines phases pourront ajouter les routes et les
            composants métier.
          </p>
        </header>

        <section aria-labelledby="foundation-title" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="foundation-title" className="text-base font-semibold text-foreground">
              Socle technique
            </h2>
            <p className="text-sm text-muted-foreground">
              Les conventions de l’architecture frontend sont en place.
            </p>
          </div>

          <ul className="grid gap-4 sm:grid-cols-3">
            {foundations.map((foundation) => (
              <li
                key={foundation.title}
                className="rounded-lg border border-border bg-card p-5 shadow-sm"
              >
                <p className="text-sm font-medium text-foreground">{foundation.title}</p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {foundation.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="text-caption uppercase tracking-wider text-muted-foreground">404</p>
        <h1 className="mt-2 text-xl font-semibold text-foreground">Page introuvable</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          La page demandée n’existe pas ou n’est pas encore disponible.
        </p>
        <Link
          className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand-700"
          to="/"
        >
          Retour à l’accueil
        </Link>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<FoundationPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
