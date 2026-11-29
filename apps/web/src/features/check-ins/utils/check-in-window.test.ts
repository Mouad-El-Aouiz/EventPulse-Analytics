import { describe, expect, it } from 'vitest';
import { getCheckInWindow } from './check-in-window';

describe('check-in window projection', () => {
  it('applies the configured minute offsets to the event boundaries', () => {
    const window = getCheckInWindow({
      startAt: '2026-03-01T09:00:00.000Z',
      endAt: '2026-03-01T17:00:00.000Z',
      checkInOpensOffsetMinutes: -30,
      checkInClosesOffsetMinutes: 45,
    });

    expect(window).toEqual({
      opensAt: '2026-03-01T08:30:00.000Z',
      closesAt: '2026-03-01T17:45:00.000Z',
    });
  });

  it('returns null boundaries when an event date is invalid', () => {
    const window = getCheckInWindow({
      startAt: 'not-a-date',
      endAt: '2026-03-01T17:00:00.000Z',
      checkInOpensOffsetMinutes: 0,
      checkInClosesOffsetMinutes: 0,
    });

    expect(window).toEqual({
      opensAt: null,
      closesAt: '2026-03-01T17:00:00.000Z',
    });
  });
});
