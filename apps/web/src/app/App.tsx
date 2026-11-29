import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { GuestOnlyRoute } from '@/features/auth/components/guest-only-route';
import { ProtectedRoute } from '@/features/auth/components/protected-route';
import { LoginPage } from '@/features/auth/pages/login-page';
import { OverviewPage } from '@/features/overview/pages/overview-page';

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
          to="/overview"
        >
          Retour au tableau de bord
        </Link>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Navigate replace to="/overview" />} />
        <Route path="/overview" element={<OverviewPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
