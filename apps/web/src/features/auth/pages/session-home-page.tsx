import { Activity, Building2, Loader2, LogOut, Mail, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';
import type { AuthRole } from '../auth.types';
import { SessionLoading } from '../components/session-loading';
import { sessionManager } from '../session/session-manager';
import { getOrganizationSwitchErrorMessage } from '../utils/auth-errors';

const ROLE_LABELS: Record<AuthRole, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Administrateur',
  EVENT_MANAGER: 'Responsable événement',
  ANALYST: 'Analyste',
  VIEWER: 'Lecteur',
};

export function SessionHomePage() {
  const user = useSessionStore((state) => state.user);
  const activeOrganization = useSessionStore((state) => state.activeOrganization);
  const organizations = useSessionStore((state) => state.organizations);
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  if (user === null || activeOrganization === null) {
    return <SessionLoading />;
  }

  async function handleOrganizationChange(organizationId: string): Promise<void> {
    if (organizationId === activeOrganization?.id) {
      return;
    }

    setSwitching(true);
    setSwitchError(null);

    try {
      await sessionManager.switchOrganization(organizationId);
    } catch (error) {
      setSwitchError(getOrganizationSwitchErrorMessage(error));
    } finally {
      setSwitching(false);
    }
  }

  async function handleLogout(): Promise<void> {
    setLoggingOut(true);
    await sessionManager.logout();
    navigate('/login', { replace: true });
  }

  return (
    <main className="min-h-dvh px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </span>
            <div>
              <p className="text-caption uppercase tracking-wider text-muted-foreground">
                EventPulse Analytics
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                Session active
              </h1>
            </div>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border-strong bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            onClick={() => {
              void handleLogout();
            }}
          >
            {loggingOut ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <LogOut aria-hidden="true" className="size-4" />
            )}
            {loggingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <UserRound aria-hidden="true" className="size-4" />
              <h2 className="text-sm font-medium">Utilisateur</h2>
            </div>
            <p className="mt-4 text-lg font-semibold text-foreground">{user.displayName}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <Mail aria-hidden="true" className="size-4" />
              {user.email}
            </p>
          </article>

          <article className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Building2 aria-hidden="true" className="size-4" />
              <h2 className="text-sm font-medium">Organisation active</h2>
            </div>
            <p className="mt-4 text-lg font-semibold text-foreground">{activeOrganization.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Rôle : {ROLE_LABELS[activeOrganization.role]}
            </p>
          </article>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-1">
            <h2 className="text-sm font-medium text-foreground">Changer d’organisation</h2>
            <p className="text-sm text-muted-foreground">
              Le changement recharge le contexte de session et vide le cache des données.
            </p>
          </div>

          <label className="mt-5 flex max-w-md flex-col gap-1.5">
            <span className="text-sm font-medium text-foreground">Organisation</span>
            <select
              className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
              value={activeOrganization.id}
              disabled={switching || organizations.length < 2}
              onChange={(event) => {
                void handleOrganizationChange(event.target.value);
              }}
            >
              {organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name} — {ROLE_LABELS[organization.role]}
                </option>
              ))}
            </select>
          </label>

          {switching ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Changement d’organisation…
            </p>
          ) : null}

          {switchError === null ? null : (
            <p className="mt-3 text-sm text-danger" role="alert">
              {switchError}
            </p>
          )}

          {organizations.length < 2 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Aucune autre organisation n’est disponible pour ce compte.
            </p>
          ) : null}
        </section>

        <p className="text-xs leading-5 text-muted-foreground">
          Les rôles affichés sont informatifs. Les autorisations sont contrôlées exclusivement par
          l’API.
        </p>
      </div>
    </main>
  );
}
