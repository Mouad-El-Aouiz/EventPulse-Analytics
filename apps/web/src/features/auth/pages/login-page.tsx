import { Activity } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LoginForm } from '../components/login-form';
import { getSafeReturnTo } from '../utils/return-to';

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = getSafeReturnTo(new URLSearchParams(location.search).get('returnTo'));

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-caption uppercase tracking-wider text-muted-foreground">
              EventPulse Analytics
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Connexion</h1>
          </div>
        </div>

        <section className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <p className="mb-6 text-sm leading-6 text-muted-foreground">
            Connectez-vous pour accéder à votre espace d’analyse d’événements.
          </p>
          <LoginForm
            onSuccess={() => {
              navigate(returnTo, { replace: true });
            }}
          />
        </section>
      </div>
    </main>
  );
}
