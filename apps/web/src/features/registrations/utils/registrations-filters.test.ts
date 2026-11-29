import { describe, expect, it } from 'vitest';
import {
  isRegistrationFilterRangeInvalid,
  readRegistrationListFilters,
  toRegistrationQuery,
  writeRegistrationListFilters,
} from './registrations-filters';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';
const PARTICIPANT_ID = '33333333-3333-4333-8333-333333333333';

describe('registration list filters', () => {
  it('reads valid filters from the URL', () => {
    const filters = readRegistrationListFilters(
      new URLSearchParams({
        status: 'CONFIRMED',
        source: 'MANUAL',
        from: '2026-01-01',
        to: '2026-02-01',
        sort: 'createdAt',
      }),
    );

    expect(filters).toEqual({
      status: 'CONFIRMED',
      source: 'MANUAL',
      from: '2026-01-01',
      to: '2026-02-01',
      sort: 'createdAt',
    });
  });

  it('discards unknown status, source, sort and impossible dates', () => {
    const filters = readRegistrationListFilters(
      new URLSearchParams({
        status: 'UNKNOWN',
        source: 'PHONE',
        from: '2026-02-31',
        to: 'invalid',
        sort: 'random',
      }),
    );

    expect(filters).toEqual({
      status: '',
      source: '',
      from: '',
      to: '',
      sort: '-registeredAt',
    });
  });

  it('writes filters without dropping the event and participant scopes', () => {
    const base = new URLSearchParams({ eventId: EVENT_ID, participantId: PARTICIPANT_ID });
    const params = writeRegistrationListFilters(
      {
        status: 'WAITLISTED',
        source: '',
        from: '2026-03-01',
        to: '',
        sort: '-registeredAt',
      },
      base,
    );

    expect(params.get('eventId')).toBe(EVENT_ID);
    expect(params.get('participantId')).toBe(PARTICIPANT_ID);
    expect(params.get('status')).toBe('WAITLISTED');
    expect(params.get('from')).toBe('2026-03-01');
    expect(params.has('source')).toBe(false);
    expect(params.has('to')).toBe(false);
    expect(params.has('sort')).toBe(false);
  });

  it('converts date inputs into an exclusive UTC upper bound and forwards valid scopes', () => {
    const query = toRegistrationQuery(
      {
        status: 'PENDING',
        source: 'IMPORT',
        from: '2026-01-01',
        to: '2026-01-31',
        sort: '-createdAt',
      },
      EVENT_ID,
      PARTICIPANT_ID,
    );

    expect(query).toEqual({
      eventId: EVENT_ID,
      participantId: PARTICIPANT_ID,
      status: 'PENDING',
      source: 'IMPORT',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-createdAt',
    });
  });

  it('drops invalid event and participant identifiers', () => {
    const query = toRegistrationQuery(
      {
        status: '',
        source: '',
        from: '',
        to: '',
        sort: '-registeredAt',
      },
      'not-a-uuid',
      '',
    );

    expect(query.eventId).toBeUndefined();
    expect(query.participantId).toBeUndefined();
    expect(query.status).toBeUndefined();
    expect(query.source).toBeUndefined();
  });

  it('detects an inverted date range', () => {
    expect(
      isRegistrationFilterRangeInvalid({
        status: '',
        source: '',
        from: '2026-02-01',
        to: '2026-01-01',
        sort: '-registeredAt',
      }),
    ).toBe(true);
    expect(
      isRegistrationFilterRangeInvalid({
        status: '',
        source: '',
        from: '2026-01-01',
        to: '2026-02-01',
        sort: '-registeredAt',
      }),
    ).toBe(false);
  });
});
