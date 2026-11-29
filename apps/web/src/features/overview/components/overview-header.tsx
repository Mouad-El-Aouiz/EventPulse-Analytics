import {
  Activity,
  Building2,
  CalendarDays,
  Layers3,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';
import { sessionManager } from '@/features/auth/session/session-manager';
import { getOrganizationSwitchErrorMessage } from '@/features/auth/utils/auth-errors';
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

export function OverviewHeader() {
  const user = useSessionStore((state) => state.user);
  const activeOrganization = useSessionStore((state) => state.activeOrganization);
  const organizations = useSessionStore((state) => state.organizations);
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  if (activeOrganization === null || user === null) {
    return null;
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
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-caption uppercase tracking-wider text-muted-foreground">
              EventPulse Analytics
            </p>
            <p className="text-sm font-semibold text-foreground">Vue d’ensemble</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Organisation active
            <select
              value={activeOrganization.id}
              disabled={switching || organizations.length < 2}
              className="h-10 min-w-56 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm disabled:cursor-not-allowed disabled:opacity-70"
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

          <div className="flex items-center gap-2">
            <p className="hidden text-xs text-muted-foreground md:block">{user.displayName}</p>
            <button
              type="button"
              disabled={loggingOut}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border-strong bg-card px-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => {
                void handleLogout();
              }}
            >
              {loggingOut ? (
                <Loader2
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
              ) : (
                <LogOut aria-hidden="true" className="size-4" />
              )}
              <span className="hidden sm:inline">
                {loggingOut ? 'Déconnexion…' : 'Se déconnecter'}
              </span>
              <span className="sr-only sm:hidden">Se déconnecter</span>
            </button>
          </div>
        </div>
      </div>

      {switching ? (
        <p
          className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 pb-3 text-sm text-muted-foreground sm:px-6 lg:px-8"
          role="status"
        >
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          Changement d’organisation…
        </p>
      ) : null}

      {switchError === null ? null : (
        <p
          className="mx-auto max-w-[1440px] px-4 pb-3 text-sm text-danger sm:px-6 lg:px-8"
          role="alert"
        >
          {switchError}
        </p>
      )}
    </header>
  );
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
