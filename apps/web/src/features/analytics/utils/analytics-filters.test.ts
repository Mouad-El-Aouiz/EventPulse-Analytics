import { describe, expect, it } from 'vitest';
import type { OverviewFilters } from '@/features/overview/utils/overview-filters';
import {
  readAdvancedKpiCodes,
  readAnalyticsScope,
  toAnalyticsQuery,
  writeAdvancedKpiCodes,
  writeAnalyticsScope,
} from './analytics-filters';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';

const FILTERS: OverviewFilters = {
  selection: { kind: 'preset', days: 30 },
  comparePrevious: true,
  from: new Date('2026-01-01T00:00:00.000Z'),
  to: new Date('2026-02-01T00:00:00.000Z'),
  warning: null,
};

describe('analytics filters', () => {
  it('reads valid scope filters and defaults geography to country', () => {
    expect(
      readAnalyticsScope(
        new URLSearchParams({
          eventId: EVENT_ID,
          eventType: 'CONFERENCE',
          mode: 'historical',
          geoLevel: 'city',
        }),
      ),
    ).toEqual({
      eventId: EVENT_ID,
      eventType: 'CONFERENCE',
      mode: 'historical',
      geoLevel: 'city',
    });

    expect(readAnalyticsScope(new URLSearchParams())).toEqual({
      eventId: '',
      eventType: '',
      mode: '',
      geoLevel: 'country',
    });
  });

  it('discards invalid scope values', () => {
    expect(
      readAnalyticsScope(
        new URLSearchParams({
          eventId: 'not-a-uuid',
          eventType: 'FESTIVAL',
          mode: 'future',
          geoLevel: 'continent',
        }),
      ),
    ).toEqual({
      eventId: '',
      eventType: '',
      mode: '',
      geoLevel: 'country',
    });
  });

  it('writes scope parameters while preserving period and comparison parameters', () => {
    const base = new URLSearchParams({
      period: '90d',
      compare: 'previous',
      eventId: 'old',
    });
    const params = writeAnalyticsScope(
      { eventId: EVENT_ID, eventType: 'WORKSHOP', mode: 'dedicated', geoLevel: 'country' },
      base,
    );

    expect(params.get('period')).toBe('90d');
    expect(params.get('compare')).toBe('previous');
    expect(params.get('eventId')).toBe(EVENT_ID);
    expect(params.get('eventType')).toBe('WORKSHOP');
    expect(params.get('mode')).toBe('dedicated');
    expect(params.has('geoLevel')).toBe(false);
  });

  it('builds the API query from period filters and scope', () => {
    const query = toAnalyticsQuery(FILTERS, {
      eventId: EVENT_ID,
      eventType: 'TRADE_SHOW',
      mode: '',
      geoLevel: 'region',
    });

    expect(query).toEqual({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      comparePrevious: true,
      eventId: EVENT_ID,
      eventType: 'TRADE_SHOW',
      mode: undefined,
      geoLevel: 'region',
    });
  });

  it('reads and writes advanced KPI code lists without duplicates', () => {
    expect(readAdvancedKpiCodes(new URLSearchParams({ kpis: 'REG-001, REV-003,REG-001' }))).toEqual(
      ['REG-001', 'REV-003'],
    );
    expect(readAdvancedKpiCodes(new URLSearchParams())).toEqual([]);

    const base = new URLSearchParams({ period: '30d', kpis: 'OLD' });
    const written = writeAdvancedKpiCodes(['REG-001', 'REV-003'], base);

    expect(written.get('period')).toBe('30d');
    expect(written.get('kpis')).toBe('REG-001,REV-003');
    expect(writeAdvancedKpiCodes(null, written).has('kpis')).toBe(false);
  });
});
