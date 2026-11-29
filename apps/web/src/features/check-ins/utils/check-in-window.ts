import type { EventView } from '@/features/events/events.types';

export interface CheckInWindow {
  opensAt: string | null;
  closesAt: string | null;
}

const MINUTE_MS = 60_000;

function offsetDate(value: string, offsetMinutes: number): string | null {
  const date = new Date(value);

  if (Number.isNaN(date.getTime()) || !Number.isFinite(offsetMinutes)) {
    return null;
  }

  return new Date(date.getTime() + offsetMinutes * MINUTE_MS).toISOString();
}

// Informational projection of the event configuration; the backend remains
// authoritative for eligibility decisions.
export function getCheckInWindow(
  event: Pick<
    EventView,
    'startAt' | 'endAt' | 'checkInOpensOffsetMinutes' | 'checkInClosesOffsetMinutes'
  >,
): CheckInWindow {
  return {
    opensAt: offsetDate(event.startAt, event.checkInOpensOffsetMinutes),
    closesAt: offsetDate(event.endAt, event.checkInClosesOffsetMinutes),
  };
}
