import { describe, expect, it } from 'vitest';
import {
  isParticipantFilterRangeInvalid,
  readParticipantListFilters,
  toParticipantQuery,
  writeParticipantListFilters,
} from './participants-filters';

const EVENT_ID = '33333333-3333-4333-8333-333333333333';

describe('participant list filters', () => {
  it('reads valid filters from the URL', () => {
    const filters = readParticipantListFilters(
      new URLSearchParams({
        q: ' amina ',
        country: 'fr',
        region: ' Île-de-France ',
        city: ' Paris ',
        from: '2026-01-01',
        to: '2026-02-01',
        sort: 'email',
      }),
    );

    expect(filters).toEqual({
      q: 'amina',
      country: 'FR',
      region: 'Île-de-France',
      city: 'Paris',
      from: '2026-01-01',
      to: '2026-02-01',
      sort: 'email',
    });
  });

  it('discards short searches, invalid countries, sorts and impossible dates', () => {
    const filters = readParticipantListFilters(
      new URLSearchParams({
        q: 'a',
        country: 'FRA',
        from: '2026-02-31',
        to: 'invalid',
        sort: 'random',
      }),
    );

    expect(filters).toEqual({
      q: '',
      country: '',
      region: '',
      city: '',
      from: '',
      to: '',
      sort: '-createdAt',
    });
  });

  it('writes filters without dropping the event scope', () => {
    const base = new URLSearchParams({ eventId: EVENT_ID, participantId: 'ignored' });
    const params = writeParticipantListFilters(
      {
        q: '  amina  ',
        country: 'fr',
        region: '',
        city: ' Paris ',
        from: '2026-03-01',
        to: '',
        sort: '-createdAt',
      },
      base,
    );

    expect(params.get('eventId')).toBe(EVENT_ID);
    expect(params.get('q')).toBe('amina');
    expect(params.get('country')).toBe('FR');
    expect(params.get('city')).toBe('Paris');
    expect(params.get('from')).toBe('2026-03-01');
    expect(params.has('to')).toBe(false);
    expect(params.has('sort')).toBe(false);
  });

  it('converts date inputs into an exclusive UTC upper bound and forwards the event', () => {
    const query = toParticipantQuery(
      {
        q: 'amina',
        country: 'FR',
        region: '',
        city: '',
        from: '2026-01-01',
        to: '2026-01-31',
        sort: 'lastName',
      },
      EVENT_ID,
    );

    expect(query).toEqual({
      eventId: EVENT_ID,
      q: 'amina',
      country: 'FR',
      region: undefined,
      city: undefined,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: 'lastName',
    });
  });

  it('detects an inverted date range', () => {
    expect(
      isParticipantFilterRangeInvalid({
        q: '',
        country: '',
        region: '',
        city: '',
        from: '2026-02-01',
        to: '2026-01-01',
        sort: '-createdAt',
      }),
    ).toBe(true);
    expect(
      isParticipantFilterRangeInvalid({
        q: '',
        country: '',
        region: '',
        city: '',
        from: '2026-01-01',
        to: '2026-02-01',
        sort: '-createdAt',
      }),
    ).toBe(false);
  });
});
