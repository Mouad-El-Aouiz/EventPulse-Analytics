import { describe, expect, it } from 'vitest';
import { previousPeriod, resolvePeriod } from '../../../src/modules/analytics/analytics.errors.js';

describe('analytics period resolution', () => {
  it('treats an omitted period as "no period"', () => {
    expect(resolvePeriod(undefined, undefined)).toBeNull();
  });

  it('rejects half-open bounds and inverted/equal ranges', () => {
    const from = new Date('2026-01-01T00:00:00Z');

    expect(() => resolvePeriod(from, undefined)).toThrowError(
      expect.objectContaining({ statusCode: 400, code: 'ANALYTICS_PERIOD_INVALID' }),
    );
    expect(() => resolvePeriod(undefined, from)).toThrowError(
      expect.objectContaining({ statusCode: 400, code: 'ANALYTICS_PERIOD_INVALID' }),
    );
    expect(() => resolvePeriod(from, from)).toThrowError(
      expect.objectContaining({ statusCode: 400, code: 'ANALYTICS_PERIOD_INVALID' }),
    );
    expect(() => resolvePeriod(new Date('2026-02-01T00:00:00Z'), from)).toThrowError(
      expect.objectContaining({ code: 'ANALYTICS_PERIOD_INVALID' }),
    );
  });

  it('keeps the period half-open as [from, to)', () => {
    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-02-01T00:00:00Z');
    const period = resolvePeriod(from, to);

    expect(period).toEqual({ from, to });
    expect(period?.from.getTime()).toBeLessThan(period?.to.getTime() ?? 0);
  });

  it('computes the previous window with the same duration, ending at "from"', () => {
    const period = {
      from: new Date('2026-02-01T00:00:00Z'),
      to: new Date('2026-03-01T00:00:00Z'),
    };
    const previous = previousPeriod(period);

    expect(previous.to.toISOString()).toBe(period.from.toISOString());
    // February 2026 has 28 days, so the previous window starts on January 4th.
    expect(previous.from.toISOString()).toBe('2026-01-04T00:00:00.000Z');
    expect(previous.to.getTime() - previous.from.getTime()).toBe(
      period.to.getTime() - period.from.getTime(),
    );
  });

  it('preserves exact odd milliseconds in the previous window', () => {
    const period = {
      from: new Date('2026-01-01T00:00:00.123Z'),
      to: new Date('2026-01-01T12:00:00.456Z'),
    };
    const previous = previousPeriod(period);

    expect(previous.to.getTime()).toBe(period.from.getTime());
    expect(previous.from.getTime()).toBe(
      period.from.getTime() - (period.to.getTime() - period.from.getTime()),
    );
  });
});
