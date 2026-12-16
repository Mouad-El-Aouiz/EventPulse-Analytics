import {
  Activity,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  FileDown,
  FileUp,
  Gauge,
  KeyRound,
  ScrollText,
  Settings,
  ShieldCheck,
  Store,
  Ticket,
  Users,
  UserRoundSearch,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Capability } from './permissions';

export interface NavigationItem {
  label: string;
  to: string;
  icon: LucideIcon;
  capability: Capability;
  description?: string;
  badge?: string;
}

export interface NavigationSection {
  label: string | null;
  items: NavigationItem[];
}

export const NAVIGATION_SECTIONS: NavigationSection[] = [
  {
    label: null,
    items: [
      {
        label: "Vue d'ensemble",
        to: '/overview',
        icon: Gauge,
        capability: 'events.view',
      },
    ],
  },
  {
    label: 'Gestion',
    items: [
      {
        label: 'Événements',
        to: '/events',
        icon: CalendarDays,
        capability: 'events.view',
      },
      {
        label: 'Participants',
        to: '/participants',
        icon: Users,
        capability: 'participants.view',
      },
      {
        label: 'Inscriptions',
        to: '/registrations',
        icon: Ticket,
        capability: 'registrations.view',
      },
      {
        label: 'Paiements & remboursements',
        to: '/payments',
        icon: CreditCard,
        capability: 'payments.view',
      },
      {
        label: 'Check-ins',
        to: '/check-ins',
        icon: ClipboardCheck,
        capability: 'checkins.view',
      },
      {
        label: 'Exposants & stands',
        to: '/exhibitors',
        icon: Store,
        capability: 'exhibitors.view',
      },
      {
        label: 'Ingestion',
        to: '/ingestion',
        icon: FileUp,
        capability: 'imports.view',
      },
    ],
  },
  {
    label: 'Analyse',
    items: [
      {
        label: 'Analytics événements',
        to: '/analytics/events',
        icon: BarChart3,
        capability: 'analytics.view',
      },
      {
        label: 'Analytics revenus',
        to: '/analytics/revenue',
        icon: Activity,
        capability: 'analytics.view',
      },
      {
        label: 'Analytics audience',
        to: '/analytics/audience',
        icon: UserRoundSearch,
        capability: 'analytics.view',
      },
      {
        label: 'Analytics exposants',
        to: '/analytics/exhibitors',
        icon: BarChart3,
        capability: 'analytics.view',
      },
      {
        label: 'Analytics avancées',
        to: '/analytics/advanced',
        icon: BarChart3,
        capability: 'analytics.advanced',
        badge: 'Optionnel',
      },
    ],
  },
  {
    label: 'Rapports',
    items: [
      {
        label: 'Rapports & exports',
        to: '/reports',
        icon: FileDown,
        capability: 'reports.view',
      },
    ],
  },
  {
    label: 'Administration',
    items: [
      {
        label: 'Membres & rôles',
        to: '/admin/members',
        icon: ShieldCheck,
        capability: 'admin.members',
      },
      {
        label: "Paramètres de l'organisation",
        to: '/admin/settings',
        icon: Settings,
        capability: 'admin.settings',
      },
      {
        label: "Clés d'API",
        to: '/admin/api-keys',
        icon: KeyRound,
        capability: 'admin.apiKeys',
      },
      {
        label: "Journal d'audit",
        to: '/admin/audit',
        icon: ScrollText,
        capability: 'admin.audit',
      },
    ],
  },
];

export function isNavigationItemActive(pathname: string, item: NavigationItem): boolean {
  if (item.to === '/overview') {
    return pathname === item.to;
  }

  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}
