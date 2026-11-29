import { Activity, X } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { NAVIGATION_SECTIONS } from '@/config/navigation';
import { cn } from '@/lib/utils';
import { ROLE_LABELS } from '@/lib/labels';
import { usePermissions } from '@/hooks/use-permissions';
import { useSessionStore } from '@/stores/session.store';
import { Badge } from '@/components/ui/badge';

function SidebarNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = usePermissions();

  return (
    <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 pb-4">
      {NAVIGATION_SECTIONS.map((section) => {
        const items = section.items.filter((item) => can(item.capability));

        if (items.length === 0) {
          return null;
        }

        return (
          <div key={section.label ?? 'principal'} className="mt-5 first:mt-2">
            {section.label === null ? null : (
              <p className="px-3 pb-2 text-caption font-semibold uppercase tracking-wider text-muted-foreground">
                {section.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-accent text-accent-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )
                      }
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.7} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.badge === undefined ? null : (
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const activeOrganization = useSessionStore((state) => state.activeOrganization);

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">EventPulse</p>
          <p className="text-xs text-muted-foreground">Analytics</p>
        </div>
      </div>
      <SidebarNavigation onNavigate={onNavigate} />
      {activeOrganization === null ? null : (
        <div className="border-t border-border px-5 py-4">
          <p className="truncate text-sm font-medium text-foreground">{activeOrganization.name}</p>
          <Badge className="mt-1.5" tone="brand" withDot={false}>
            {ROLE_LABELS[activeOrganization.role]}
          </Badge>
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-border lg:block">
      <SidebarContent />
    </aside>
  );
}

export function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <button
        type="button"
        aria-label="Fermer le menu"
        className="absolute inset-0 bg-neutral-950/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu de navigation"
        className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-lg"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 z-10 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Fermer le menu"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}
