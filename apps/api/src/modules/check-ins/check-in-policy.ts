import type { CheckInReason, CheckInStatus, EventStatus, RegistrationStatus } from '@prisma/client';

const WINDOW_MINUTE_MS = 60_000;

export interface CheckInEligibilityInput {
  event: {
    status: EventStatus;
    startAt: Date;
    endAt: Date;
    checkInOpensOffsetMinutes: number;
    checkInClosesOffsetMinutes: number;
  };
  registrationStatus: RegistrationStatus | null;
  hasValidCheckIn: boolean;
  checkedInAt: Date;
}

export type CheckInEligibility =
  { status: 'VALID'; reason: null } | { status: 'INVALID'; reason: CheckInReason };

export function withinCheckInWindow(
  startAt: Date,
  endAt: Date,
  opensOffsetMinutes: number,
  closesOffsetMinutes: number,
  checkedInAt: Date,
): boolean {
  const opensAt = startAt.getTime() + opensOffsetMinutes * WINDOW_MINUTE_MS;
  const closesAt = endAt.getTime() + closesOffsetMinutes * WINDOW_MINUTE_MS;
  const instant = checkedInAt.getTime();

  return instant >= opensAt && instant <= closesAt;
}

// Single source of truth shared by the manual check-in service and CSV imports
// so a file can never relax eligibility compared with the back-office.
export function evaluateCheckInEligibility(input: CheckInEligibilityInput): CheckInEligibility {
  const { event } = input;

  if (event.status === 'CANCELLED') {
    return { status: 'INVALID', reason: 'EVENT_CANCELLED' };
  }

  if (input.registrationStatus === 'CANCELLED') {
    return { status: 'INVALID', reason: 'REGISTRATION_CANCELLED' };
  }

  if (input.registrationStatus !== 'CONFIRMED') {
    return { status: 'INVALID', reason: 'REGISTRATION_NOT_CONFIRMED' };
  }

  if (
    !withinCheckInWindow(
      event.startAt,
      event.endAt,
      event.checkInOpensOffsetMinutes,
      event.checkInClosesOffsetMinutes,
      input.checkedInAt,
    )
  ) {
    return { status: 'INVALID', reason: 'OUTSIDE_WINDOW' };
  }

  if (input.hasValidCheckIn) {
    return { status: 'INVALID', reason: 'DUPLICATE' };
  }

  return { status: 'VALID', reason: null };
}

export type { CheckInStatus };
