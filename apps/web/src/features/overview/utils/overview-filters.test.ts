import { describe, expect, it } from 'vitest';
import {
  buildOverviewSearchParams,
  getPeriodLabel,
  readOverviewFilters,
  validateCustomRange,
} from './overview-filters';
import { overviewKeys } from './overview-keys';

const ANCHOR = new Date(2026, 10, 15, 12, 30, 0);
const DAY_MS = 86_400_000;

describe('overview filters', () => {
  it('applies the default 30-day rolling period without comparison', () => {
    const filters = readOverviewFilters(new URLSearchParams(), ANCHOR);

    expect(filters.selection).toEqual({ kind: 'preset', days: 30 });
    expect(filters.comparePrevious).toBe(false);
    expect(filters.warning).toBeNull();
    expect(filters.to.getTime()).toBe(ANCHOR.getTime());
    expect(ANCHOR.getTime() - filters.from.getTime()).toBe(30 * DAY_MS);
    expect(getPeriodLabel(filters.selection)).toBe('30 derniers jours');
  });

  it('reads predefined periods and the comparison flag from the URL', () => {
    const weekly = readOverviewFilters(new URLSearchParams('period=7d&compare=previous'), ANCHOR);
    const quarterly = readOverviewFilters(new URLSearchParams('period=90d'), ANCHOR);

    expect(weekly.selection).toEqual({ kind: 'preset', days: 7 });
    expect(weekly.comparePrevious).toBe(true);
    expect(ANCHOR.getTime() - weekly.from.getTime()).toBe(7 * DAY_MS);
    expect(quarterly.selection).toEqual({ kind: 'preset', days: 90 });
    expect(ANCHOR.getTime() - quarterly.from.getTime()).toBe(90 * DAY_MS);
  });

  it('reads a custom range as local days with an exclusive end boundary', () => {
    const filters = readOverviewFilters(
      new URLSearchParams('period=custom&from=2026-11-01&to=2026-11-03'),
      ANCHOR,
    );

    expect(filters.selection).toEqual({
      kind: 'custom',
      from: '2026-11-01',
      to: '2026-11-03',
    });
    expect(filters.warning).toBeNull();
    expect(filters.from.getFullYear()).toBe(2026);
    expect(filters.from.getMonth()).toBe(10);
    expect(filters.from.getDate()).toBe(1);
    expect(filters.from.getHours()).toBe(0);
    expect(filters.to.getDate()).toBe(4);
    expect(filters.to.getHours()).toBe(0);
    expect(getPeriodLabel(filters.selection)).toBe('Période personnalisée');
  });

  it.each([
    ['missing values', 'period=custom&from=2026-11-01'],
    ['invalid calendar date', 'period=custom&from=2026-02-30&to=2026-03-01'],
    ['reversed dates', 'period=custom&from=2026-11-05&to=2026-11-01'],
  ])('falls back to 30 days with a warning for %s', (_label, search) => {
    const filters = readOverviewFilters(new URLSearchParams(search), ANCHOR);

    expect(filters.selection).toEqual({ kind: 'preset', days: 30 });
    expect(filters.warning).not.toBeNull();
    expect(ANCHOR.getTime() - filters.from.getTime()).toBe(30 * DAY_MS);
  });

  it('falls back with a warning for an unknown period', () => {
    const filters = readOverviewFilters(new URLSearchParams('period=12m'), ANCHOR);

    expect(filters.selection).toEqual({ kind: 'preset', days: 30 });
    expect(filters.warning).toContain('n’est pas reconnue');
  });

  it('builds a canonical URL for presets and custom ranges', () => {
    const current = new URLSearchParams('foo=bar&period=custom&from=2026-01-01&to=2026-01-02');
    const preset = buildOverviewSearchParams(current, { kind: 'preset', days: 7 }, true);
    const custom = buildOverviewSearchParams(
      preset,
      { kind: 'custom', from: '2026-11-01', to: '2026-11-10' },
      false,
    );

    expect(preset.toString()).toBe('foo=bar&period=7d&compare=previous');
    expect(custom.toString()).toBe('foo=bar&period=custom&from=2026-11-01&to=2026-11-10');
  });

  it('validates custom ranges before applying them', () => {
    expect(validateCustomRange('2026-11-01', '2026-11-03')).toEqual({
      selection: { kind: 'custom', from: '2026-11-01', to: '2026-11-03' },
      error: null,
    });
    expect(validateCustomRange('', '2026-11-03').selection).toBeNull();
    expect(validateCustomRange('2026-11-05', '2026-11-03').error).toContain('précéder');
  });
});

describe('overview query keys', () => {
  const params = {
    from: '2026-10-01T00:00:00.000Z',
    to: '2026-11-01T00:00:00.000Z',
    comparePrevious: true,
  };

  it('isolates stats by organization, period and comparison mode', () => {
    const alpha = overviewKeys.stats('org-alpha', params);
    const beta = overviewKeys.stats('org-beta', params);
    const withoutComparison = overviewKeys.stats('org-alpha', {
      ...params,
      comparePrevious: false,
    });
    const otherPeriod = overviewKeys.stats('org-alpha', {
      ...params,
      from: '2026-09-01T00:00:00.000Z',
    });

    expect(alpha).toEqual(['overview', 'org-alpha', 'stats', params.from, params.to, 'previous']);
    expect(beta).not.toEqual(alpha);
    expect(withoutComparison).not.toEqual(alpha);
    expect(otherPeriod).not.toEqual(alpha);
  });

  it('isolates revenue and event caches per organization', () => {
    const revenue = overviewKeys.revenue('org-alpha', params);
    const events = overviewKeys.events('org-alpha', 6);

    expect(revenue).toEqual(['overview', 'org-alpha', 'revenue', params.from, params.to]);
    expect(events).toEqual(['overview', 'org-alpha', 'events', 6]);
    expect(events).not.toEqual(overviewKeys.events('org-beta', 6));
  });
});
