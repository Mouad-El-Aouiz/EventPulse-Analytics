import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheck,
  Banknote,
  LayoutGrid,
  Ticket,
  Undo2,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  EventStatus,
  EventType,
  KpiCode,
  KpiComparison,
  KpiResult,
  KpiUnit,
  NaReason,
} from '../overview.types';

const countFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const percentFormatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const currencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const compactCurrencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const KPI_REASON_LABELS: Record<NaReason, string> = {
  NO_DATA: 'Aucune donnée sur la période',
  ZERO_DENOMINATOR: 'Dénominateur nul',
  NO_CONFIRMED_REGISTRATIONS: 'Aucune inscription confirmée',
  NO_CHECKINS: 'Aucun check-in',
  NO_TRANSACTIONS: 'Aucune transaction',
  NO_BOOTHS: 'Aucun stand',
  NO_VALUED_RESERVATIONS: 'Aucune réservation valorisée',
  NO_KNOWN_VALUES: 'Aucune valeur renseignée',
  NO_ATTENDEES: 'Aucun participant présent',
};

export function formatNumber(value: number): string {
  return countFormatter.format(value);
}

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatCompactCurrency(value: number): string {
  return compactCurrencyFormatter.format(value);
}

export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)}\u00A0%`;
}

export function formatSignedPercent(value: number): string {
  return `${value > 0 ? '+' : ''}${formatPercent(value)}`;
}

export function formatUnitValue(value: number, unit: KpiUnit): string {
  switch (unit) {
    case 'count':
      return formatNumber(value);
    case 'percent':
      return formatPercent(value);
    case 'EUR':
      return formatCurrency(value);
  }
}

export function formatKpiValue(kpi: KpiResult): string {
  if (kpi.status === 'N_A' || kpi.value === null) {
    return 'N/A';
  }

  return formatUnitValue(kpi.value, kpi.unit);
}

export function getKpiReasonLabel(reason: NaReason | undefined): string {
  return reason === undefined ? 'Donnée indisponible' : KPI_REASON_LABELS[reason];
}

export function formatComparisonPrevious(comparison: KpiComparison, unit: KpiUnit): string {
  if (comparison.status === 'N_A' || comparison.value === null) {
    return 'N/A';
  }

  return formatUnitValue(comparison.value, unit);
}

export function formatComparisonDelta(delta: number | null): string {
  return delta === null ? 'Variation non calculable' : formatSignedPercent(delta);
}

function dateFormatter(
  timeZone: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('fr-FR', {
    ...options,
    ...(timeZone === undefined ? {} : { timeZone }),
  });
}

function formatDay(value: Date, timeZone: string | undefined): string {
  return dateFormatter(timeZone, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(value);
}

export function formatPeriodRange(
  fromIso: string,
  toIso: string,
  timeZone: string | undefined,
): string {
  const from = new Date(fromIso);
  const to = new Date(toIso);

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return 'Période indisponible';
  }

  return `du ${formatDay(from, timeZone)} au ${formatDay(new Date(to.getTime() - 1), timeZone)}`;
}

export function formatEventDateRange(startIso: string, endIso: string, timeZone: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Dates indisponibles';
  }

  const startLabel = dateFormatter(timeZone, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(start);
  const endLabel = dateFormatter(timeZone, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(end);

  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  EXHIBITION: 'Exposition',
  CONFERENCE: 'Conférence',
  WORKSHOP: 'Atelier',
  TRADE_SHOW: 'Salon professionnel',
  OTHER: 'Autre',
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  ONGOING: 'En cours',
  COMPLETED: 'Terminé',
  ARCHIVED: 'Archivé',
  CANCELLED: 'Annulé',
};

export const EVENT_STATUS_CLASSES: Record<EventStatus, string> = {
  DRAFT: 'border-border-strong bg-muted text-muted-foreground',
  PUBLISHED: 'border-info-border bg-info-soft text-info',
  ONGOING: 'border-success-border bg-success-soft text-success',
  COMPLETED: 'border-neutral-300 bg-neutral-100 text-neutral-700',
  ARCHIVED: 'border-border bg-background text-muted-foreground',
  CANCELLED: 'border-danger-border bg-danger-soft text-danger',
};

export const TRANSACTION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  PAID: 'Payée',
  FAILED: 'Échouée',
  CANCELLED: 'Annulée',
  PARTIALLY_REFUNDED: 'Partiellement remboursée',
  REFUNDED: 'Remboursée',
};

export interface KpiPresentation {
  label: string;
  description: string;
  icon: LucideIcon;
}

export const KPI_PRESENTATIONS: Partial<Record<KpiCode, KpiPresentation>> = {
  'REG-001': {
    label: 'Inscriptions confirmées',
    description: 'Inscriptions confirmées créées sur la période.',
    icon: Ticket,
  },
  'REG-002': {
    label: 'Taux de confirmation',
    description: 'Confirmées parmi les inscriptions actives.',
    icon: BadgeCheck,
  },
  'PAR-001': {
    label: 'Participants uniques',
    description: 'Personnes distinctes avec une inscription active.',
    icon: Users,
  },
  'REV-003': {
    label: 'Revenus bruts',
    description: 'Billets et stands encaissés, avant remboursements.',
    icon: Banknote,
  },
  'REV-004': {
    label: 'Remboursements',
    description: 'Montants remboursés sur la période.',
    icon: Undo2,
  },
  'REV-005': {
    label: 'Revenus nets',
    description: 'Revenus bruts diminués des remboursements.',
    icon: Wallet,
  },
  'EXH-004': {
    label: 'Occupation des stands',
    description: 'Stands réservés parmi les stands réservables.',
    icon: LayoutGrid,
  },
  'CHK-002': {
    label: 'Taux de présence',
    description: 'Participants présents parmi les confirmés.',
    icon: UserCheck,
  },
};

export function getKpiPresentation(kpi: KpiResult): KpiPresentation {
  return (
    KPI_PRESENTATIONS[kpi.code] ?? {
      label: kpi.name,
      description: 'Indicateur calculé par l’API.',
      icon: BadgeCheck,
    }
  );
}

export type RoleLabelSource = 'OWNER' | 'ADMIN' | 'EVENT_MANAGER' | 'ANALYST' | 'VIEWER';

export const ROLE_LABELS: Record<RoleLabelSource, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Administrateur',
  EVENT_MANAGER: 'Responsable événement',
  ANALYST: 'Analyste',
  VIEWER: 'Lecteur',
};
