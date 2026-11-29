export type PresetDays = 7 | 30 | 90;

export type OverviewPeriodSelection =
  { kind: 'preset'; days: PresetDays } | { kind: 'custom'; from: string; to: string };

export interface OverviewFilters {
  selection: OverviewPeriodSelection;
  comparePrevious: boolean;
  from: Date;
  to: Date;
  warning: string | null;
}

export const DEFAULT_PRESET_DAYS: PresetDays = 30;
export const PERIOD_OPTIONS: ReadonlyArray<{ days: PresetDays; label: string }> = [
  { days: 7, label: '7 derniers jours' },
  { days: 30, label: '30 derniers jours' },
  { days: 90, label: '90 derniers jours' },
];

const DAY_MS = 86_400_000;
const DATE_INPUT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDateInput(value: string | null): Date | null {
  if (value === null) {
    return null;
  }

  const match = DATE_INPUT_PATTERN.exec(value);

  if (match === null) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  return date;
}

function endOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

function presetFilters(days: PresetDays, anchor: Date, comparePrevious: boolean): OverviewFilters {
  return {
    selection: { kind: 'preset', days },
    comparePrevious,
    from: new Date(anchor.getTime() - days * DAY_MS),
    to: anchor,
    warning: null,
  };
}

export function readOverviewFilters(searchParams: URLSearchParams, anchor: Date): OverviewFilters {
  const comparePrevious = searchParams.get('compare') === 'previous';
  const period = searchParams.get('period');

  if (period === 'custom') {
    const fromDate = parseDateInput(searchParams.get('from'));
    const toDate = parseDateInput(searchParams.get('to'));
    const fromValue = searchParams.get('from');
    const toValue = searchParams.get('to');

    if (fromDate === null || toDate === null || fromValue === null || toValue === null) {
      return {
        ...presetFilters(DEFAULT_PRESET_DAYS, anchor, comparePrevious),
        warning: 'La période personnalisée est incomplète ou invalide. 30 jours sont appliqués.',
      };
    }

    if (fromDate > toDate) {
      return {
        ...presetFilters(DEFAULT_PRESET_DAYS, anchor, comparePrevious),
        warning: 'La date de début doit précéder la date de fin. 30 jours sont appliqués.',
      };
    }

    return {
      selection: { kind: 'custom', from: fromValue, to: toValue },
      comparePrevious,
      from: fromDate,
      to: endOfLocalDay(toDate),
      warning: null,
    };
  }

  if (period === '7d') {
    return presetFilters(7, anchor, comparePrevious);
  }

  if (period === '90d') {
    return presetFilters(90, anchor, comparePrevious);
  }

  if (period === '30d' || period === null) {
    return presetFilters(DEFAULT_PRESET_DAYS, anchor, comparePrevious);
  }

  return {
    ...presetFilters(DEFAULT_PRESET_DAYS, anchor, comparePrevious),
    warning: 'La période demandée n’est pas reconnue. 30 jours sont appliqués.',
  };
}

export function buildOverviewSearchParams(
  current: URLSearchParams,
  selection: OverviewPeriodSelection,
  comparePrevious: boolean,
): URLSearchParams {
  const next = new URLSearchParams(current);

  next.delete('period');
  next.delete('from');
  next.delete('to');
  next.delete('compare');

  if (selection.kind === 'preset') {
    next.set('period', `${selection.days}d`);
  } else {
    next.set('period', 'custom');
    next.set('from', selection.from);
    next.set('to', selection.to);
  }

  if (comparePrevious) {
    next.set('compare', 'previous');
  }

  return next;
}

export function validateCustomRange(
  from: string,
  to: string,
):
  | { selection: { kind: 'custom'; from: string; to: string }; error: null }
  | {
      selection: null;
      error: string;
    } {
  const fromDate = parseDateInput(from);
  const toDate = parseDateInput(to);

  if (fromDate === null || toDate === null) {
    return { selection: null, error: 'Renseignez deux dates valides.' };
  }

  if (fromDate > toDate) {
    return { selection: null, error: 'La date de début doit précéder la date de fin.' };
  }

  return { selection: { kind: 'custom', from, to }, error: null };
}

export function getPeriodLabel(selection: OverviewPeriodSelection): string {
  return selection.kind === 'preset'
    ? (PERIOD_OPTIONS.find((option) => option.days === selection.days)?.label ??
        `${selection.days} derniers jours`)
    : 'Période personnalisée';
}
