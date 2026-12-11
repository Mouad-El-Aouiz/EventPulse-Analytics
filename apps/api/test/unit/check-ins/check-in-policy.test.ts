import { describe, expect, it } from 'vitest';
import {
  evaluateCheckInEligibility,
  withinCheckInWindow,
  type CheckInEligibilityInput,
} from '../../../src/modules/check-ins/check-in-policy.js';

const baseEvent = {
  status: 'ONGOING' as const,
  startAt: new Date('2026-01-10T10:00:00.000Z'),
  endAt: new Date('2026-01-10T12:00:00.000Z'),
  checkInOpensOffsetMinutes: 0,
  checkInClosesOffsetMinutes: 0,
};

function evaluate(overrides: Partial<CheckInEligibilityInput> = {}) {
  return evaluateCheckInEligibility({
    event: baseEvent,
    registrationStatus: 'CONFIRMED',
    hasValidCheckIn: false,
    checkedInAt: new Date('2026-01-10T11:00:00.000Z'),
    ...overrides,
  });
}

describe('check-in eligibility policy', () => {
  it('validates a confirmed registration inside the window without a prior valid check-in', () => {
    expect(evaluate()).toEqual({ status: 'VALID', reason: null });
  });

  it('records DUPLICATE when a valid check-in already exists', () => {
    expect(evaluate({ hasValidCheckIn: true })).toEqual({
      status: 'INVALID',
      reason: 'DUPLICATE',
    });
  });

  it('treats the check-in window bounds as inclusive', () => {
    expect(withinCheckInWindow(baseEvent.startAt, baseEvent.endAt, 0, 0, baseEvent.startAt)).toBe(
      true,
    );
    expect(withinCheckInWindow(baseEvent.startAt, baseEvent.endAt, 0, 0, baseEvent.endAt)).toBe(
      true,
    );
    expect(
      withinCheckInWindow(
        baseEvent.startAt,
        baseEvent.endAt,
        0,
        0,
        new Date(baseEvent.startAt.getTime() - 1),
      ),
    ).toBe(false);
    expect(
      withinCheckInWindow(
        baseEvent.startAt,
        baseEvent.endAt,
        0,
        0,
        new Date(baseEvent.endAt.getTime() + 1),
      ),
    ).toBe(false);
  });

  it('applies the documented reason priority: status, then window, then duplicate', () => {
    const outsideWindow = new Date('2026-01-10T20:00:00.000Z');

    expect(
      evaluate({
        registrationStatus: 'CANCELLED',
        hasValidCheckIn: true,
        checkedInAt: outsideWindow,
      }),
    ).toEqual({ status: 'INVALID', reason: 'REGISTRATION_CANCELLED' });

    expect(
      evaluate({
        registrationStatus: 'PENDING',
        hasValidCheckIn: true,
        checkedInAt: outsideWindow,
      }),
    ).toEqual({ status: 'INVALID', reason: 'REGISTRATION_NOT_CONFIRMED' });

    expect(evaluate({ hasValidCheckIn: true, checkedInAt: outsideWindow })).toEqual({
      status: 'INVALID',
      reason: 'OUTSIDE_WINDOW',
    });

    expect(evaluate({ hasValidCheckIn: true })).toEqual({
      status: 'INVALID',
      reason: 'DUPLICATE',
    });
  });

  it('prioritises a cancelled event over every other reason', () => {
    expect(
      evaluate({
        event: { ...baseEvent, status: 'CANCELLED' },
        registrationStatus: 'CANCELLED',
        hasValidCheckIn: true,
        checkedInAt: new Date('2026-01-10T20:00:00.000Z'),
      }),
    ).toEqual({ status: 'INVALID', reason: 'EVENT_CANCELLED' });
  });

  it('rejects a missing registration status as not confirmed', () => {
    expect(evaluate({ registrationStatus: null })).toEqual({
      status: 'INVALID',
      reason: 'REGISTRATION_NOT_CONFIRMED',
    });
  });
});
