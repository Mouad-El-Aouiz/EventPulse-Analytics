const DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
};

function formatter(
  options: Intl.DateTimeFormatOptions,
  timeZone: string | undefined,
): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('fr-FR', {
    ...options,
    ...(timeZone === undefined || timeZone.length === 0 ? {} : { timeZone }),
  });
}

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: string | Date, timeZone?: string): string {
  const date = toDate(value);

  return date === null ? 'Date indisponible' : formatter(DATE_TIME_OPTIONS, timeZone).format(date);
}

export function formatDate(value: string | Date, timeZone?: string): string {
  const date = toDate(value);

  return date === null ? 'Date indisponible' : formatter(DATE_OPTIONS, timeZone).format(date);
}

export function formatDateRange(start: string, end: string, timeZone?: string): string {
  const startDate = toDate(start);
  const endDate = toDate(end);

  if (startDate === null || endDate === null) {
    return 'Dates indisponibles';
  }

  const startLabel = formatter(DATE_OPTIONS, timeZone).format(startDate);
  const endLabel = formatter(DATE_OPTIONS, timeZone).format(endDate);

  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export function formatUtcTimestamp(value: string | Date): string {
  const date = toDate(value);

  if (date === null) {
    return 'Date indisponible';
  }

  const parts = formatter(
    {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    },
    'UTC',
  ).formatToParts(date);
  const lookup = new Map(parts.map((part) => [part.type, part.value]));

  return `${lookup.get('year')}-${lookup.get('month')}-${lookup.get('day')} ${lookup.get('hour')}:${lookup.get('minute')}:${lookup.get('second')} UTC`;
}

function zonedParts(date: Date, timeZone: string): Record<string, number> {
  const parts = formatter(
    {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    },
    timeZone,
  ).formatToParts(date);
  const result: Record<string, number> = {};

  for (const part of parts) {
    if (part.type !== 'literal') {
      result[part.type] = Number(part.value);
    }
  }

  return result;
}

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year ?? 1970,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0,
  );

  return asUtc - date.getTime();
}

export function toDateTimeLocalValue(iso: string, timeZone: string): string {
  const date = toDate(iso);

  if (date === null) {
    return '';
  }

  let parts: Record<string, number>;

  try {
    parts = zonedParts(date, timeZone);
  } catch {
    parts = zonedParts(date, 'UTC');
  }

  const pad = (value: number): string => String(value).padStart(2, '0');

  return `${parts.year ?? 1970}-${pad(parts.month ?? 1)}-${pad(parts.day ?? 1)}T${pad(parts.hour ?? 0)}:${pad(parts.minute ?? 0)}`;
}

const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

export function zonedDateTimeToIso(localValue: string, timeZone: string): string | null {
  const match = LOCAL_DATE_TIME_PATTERN.exec(localValue);

  if (match === null) {
    return null;
  }

  const [, year, month, day, hour, minute, second] = match;
  const desired = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second ?? 0),
  );

  try {
    let timestamp = desired - timeZoneOffsetMs(new Date(desired), timeZone);
    timestamp = desired - timeZoneOffsetMs(new Date(timestamp), timeZone);

    const result = new Date(timestamp);

    return Number.isNaN(result.getTime()) ? null : result.toISOString();
  } catch {
    return null;
  }
}

export function toDateInputValue(iso: string, timeZone?: string): string {
  const date = toDate(iso);

  if (date === null) {
    return '';
  }

  const parts =
    timeZone === undefined
      ? {
          year: date.getFullYear(),
          month: date.getMonth() + 1,
          day: date.getDate(),
        }
      : zonedParts(date, timeZone);
  const pad = (value: number): string => String(value).padStart(2, '0');

  return `${parts.year ?? 1970}-${pad(parts.month ?? 1)}-${pad(parts.day ?? 1)}`;
}

export function todayDateInput(): string {
  return toDateInputValue(new Date().toISOString());
}

export function dateInputsToPeriod(from: string, to: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return null;
  }

  const fromDate = new Date(`${from}T00:00:00.000Z`);
  const toDate = new Date(`${to}T00:00:00.000Z`);

  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || fromDate >= toDate) {
    return null;
  }

  return {
    from: fromDate.toISOString(),
    to: new Date(toDate.getTime() + 24 * 60 * 60 * 1000).toISOString(),
  };
}

export function presetPeriod(
  days: number,
  anchor: Date = new Date(),
): { from: string; to: string } {
  return {
    from: new Date(anchor.getTime() - days * 24 * 60 * 60 * 1000).toISOString(),
    to: anchor.toISOString(),
  };
}

export function formatFileSize(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }

  if (bytes < 1024) {
    return `${bytes} o`;
  }

  const units = ['Ko', 'Mo', 'Go'];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)} ${units[unitIndex]}`;
}
