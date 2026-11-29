import { describe, expect, it } from 'vitest';
import {
  isEventFilterRangeInvalid,
  readEventListFilters,
  toEventQuery,
  writeEventListFilters,
} from './events-filters';

describe('event list filters', () => {
  it('reads valid filters from the URL', () => {
    const filters = readEventListFilters(
      new URLSearchParams({
        q: ' salon ',
        status: 'PUBLISHED',
        eventType: 'CONFERENCE',
        from: '2026-01-01',
        to: '2026-02-01',
        sort: 'name',
      }),
    );

    expect(filters).toEqual({
      q: 'salon',
      status: 'PUBLISHED',
      eventType: 'CONFERENCE',
      from: '2026-01-01',
      to: '2026-02-01',
      sort: 'name',
    });
  });

  it('discards unknown status, type, sort and impossible dates', () => {
    const filters = readEventListFilters(
      new URLSearchParams({
        q: 'a',
        status: 'UNKNOWN',
        eventType: 'FESTIVAL',
        from: '2026-02-31',
        to: 'not-a-date',
        sort: 'random',
      }),
    );

    expect(filters).toEqual({
      q: '',
      status: '',
      eventType: '',
      from: '',
      to: '',
      sort: '-startAt',
    });
  });

  it('writes only meaningful filters and trims the search', () => {
    const params = writeEventListFilters({
      q: '  tech  ',
      status: '',
      eventType: 'WORKSHOP',
      from: '2026-03-01',
      to: '',
      sort: '-startAt',
    });

    expect(params.toString()).toBe('q=tech&eventType=WORKSHOP&from=2026-03-01');
  });

  it('converts inclusive date inputs into an exclusive UTC upper bound', () => {
    const query = toEventQuery({
      q: 'salon',
      status: 'DRAFT',
      eventType: '',
      from: '2026-01-01',
      to: '2026-01-31',
      sort: '-startAt',
    });

    expect(query).toEqual({
      q: 'salon',
      status: 'DRAFT',
      eventType: undefined,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-startAt',
    });
  });

  it('detects an inverted date range', () => {
    expect(
      isEventFilterRangeInvalid({
        q: '',
        status: '',
        eventType: '',
        from: '2026-02-01',
        to: '2026-01-01',
        sort: '-startAt',
      }),
    ).toBe(true);
    expect(
      isEventFilterRangeInvalid({
        q: '',
        status: '',
        eventType: '',
        from: '2026-01-01',
        to: '2026-02-01',
        sort: '-startAt',
      }),
    ).toBe(false);
  });
});
