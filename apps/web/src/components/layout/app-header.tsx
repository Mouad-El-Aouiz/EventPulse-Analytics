import { ChevronDown, LogOut, Menu, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { EventSelect } from '@/components/domain/event-select';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { sessionManager } from '@/features/auth/session/session-manager';
import { getOrganizationSwitchErrorMessage } from '@/features/auth/utils/auth-errors';
import { usePermissions } from '@/hooks/use-permissions';
import { ROLE_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { useSessionStore } from '@/stores/session.store';
import { notifyError } from '@/stores/notification.store';

const EVENT_SCOPED_PREFIXES = [
  '/participants',
  '/registrations',
  '/payments',
  '/check-ins',
  '/ingestion',
];

function isEventScopedPath(pathname: string): boolean {
  return EVENT_SCOPED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const user = useSessionStore((state) => state.user);
  const activeOrganization = useSessionStore((state) => state.activeOrganization);
  const organizations = useSessionStore((state) => state.organizations);
  const { can } = usePermissions();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [switching, setSwitching] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    function handlePointerDown(event: MouseEvent): void {
      if (menuRef.current !== null && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  if (user === null || activeOrganization === null) {
    return null;
  }

  const showEventSelect = can('events.view') && isEventScopedPath(location.pathname);

  function handleEventChange(eventId: string): void {
    const next = new URLSearchParams(searchParams);

    if (eventId.length === 0) {
      next.delete('eventId');
    } else {
      next.set('eventId', eventId);
    }

    setSearchParams(next, { replace: true });
  }

  async function handleOrganizationChange(organizationId: string): Promise<void> {
    if (organizationId === activeOrganization?.id) {
      return;
    }

    setSwitching(true);

    try {
      await sessionManager.switchOrganization(organizationId);
      navigate('/overview', { replace: true });
    } catch (error) {
      notifyError(getOrganizationSwitchErrorMessage(error));
    } finally {
      setSwitching(false);
    }
  }

  async function handleLogout(): Promise<void> {
    setLoggingOut(true);
    setMenuOpen(false);
    await sessionManager.logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMenu}
          aria-label="Ouvrir le menu de navigation"
        >
          <Menu aria-hidden="true" className="size-5" />
        </Button>

        <div className="hidden min-w-0 flex-1 md:block">
          <p className="truncate text-sm font-medium text-foreground">{activeOrganization.name}</p>
          <p className="text-xs text-muted-foreground">Espace de travail</p>
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {showEventSelect ? (
            <EventSelect
              id="global-event-select"
              value={searchParams.get('eventId') ?? ''}
              onChange={handleEventChange}
              allowAll
              allLabel="Tous les événements"
              className="w-44 sm:w-56"
            />
          ) : null}

          <Select
            aria-label="Organisation active"
            value={activeOrganization.id}
            disabled={switching || organizations.length < 2}
            onChange={(event) => {
              void handleOrganizationChange(event.target.value);
            }}
            className="w-36 sm:w-48"
          >
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </Select>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-2.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted',
                menuOpen && 'bg-muted',
              )}
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <UserRound aria-hidden="true" className="size-4" />
              </span>
              <span className="hidden max-w-32 truncate sm:inline">{user.displayName}</span>
              <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                aria-label="Menu utilisateur"
                className="absolute right-0 top-12 z-30 w-64 rounded-lg border border-border bg-popover p-1 shadow-md"
              >
                <div className="border-b border-border px-3 py-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {ROLE_LABELS[activeOrganization.role]}
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/settings/security');
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                >
                  <ShieldCheck aria-hidden="true" className="size-4" />
                  Sécurité du compte
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={loggingOut}
                  onClick={() => {
                    void handleLogout();
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted disabled:opacity-60"
                >
                  <LogOut aria-hidden="true" className="size-4 text-muted-foreground" />
                  {loggingOut ? 'Déconnexion…' : 'Se déconnecter'}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {switching ? (
          <p className="w-full text-right text-xs text-muted-foreground" role="status">
            Changement d’organisation…
          </p>
        ) : null}
      </div>
    </header>
  );
}
