import { describe, expect, it } from 'vitest';
import {
  isCheckInFilterRangeInvalid,
  readCheckInListFilters,
  toCheckInQuery,
  writeCheckInListFilters,
} from './check-ins-filters';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';
const PARTICIPANT_ID = '33333333-3333-4333-8333-333333333333';

describe('check-in list filters', () => {
  it('reads valid filters from the URL', () => {
    const filters = readCheckInListFilters(
      new URLSearchParams({
        status: 'INVALID',
        reason: 'OUTSIDE_WINDOW',
        source: 'CSV',
        from: '2026-03-01',
        to: '2026-03-02',
        sort: 'createdAt',
      }),
    );

    expect(filters).toEqual({
      status: 'INVALID',
      reason: 'OUTSIDE_WINDOW',
      source: 'CSV',
      from: '2026-03-01',
      to: '2026-03-02',
      sort: 'createdAt',
    });
  });

  it('discards unknown status, reason, source, sort and impossible dates', () => {
    const filters = readCheckInListFilters(
      new URLSearchParams({
        status: 'MAYBE',
        reason: 'JUST_BECAUSE',
        source: 'PHONE',
        from: '2026-02-31',
        to: 'invalid',
        sort: 'random',
      }),
    );

    expect(filters).toEqual({
      status: '',
      reason: '',
      source: '',
      from: '',
      to: '',
      sort: '-checkedInAt',
    });
  });

  it('writes filters without dropping the event and participant scopes', () => {
    const base = new URLSearchParams({ eventId: EVENT_ID, participantId: PARTICIPANT_ID });
    const params = writeCheckInListFilters(
      {
        status: 'VALID',
        reason: '',
        source: 'MANUAL',
        from: '2026-03-01',
        to: '',
        sort: '-checkedInAt',
      },
      base,
    );

    expect(params.get('eventId')).toBe(EVENT_ID);
    expect(params.get('participantId')).toBe(PARTICIPANT_ID);
    expect(params.get('status')).toBe('VALID');
    expect(params.get('source')).toBe('MANUAL');
    expect(params.get('from')).toBe('2026-03-01');
    expect(params.has('reason')).toBe(false);
    expect(params.has('to')).toBe(false);
    expect(params.has('sort')).toBe(false);
  });

  it('converts date inputs into an exclusive UTC upper bound and wraps filters as arrays', () => {
    const query = toCheckInQuery(
      {
        status: 'INVALID',
        reason: 'DUPLICATE',
        source: 'INGESTION_API',
        from: '2026-03-01',
        to: '2026-03-31',
        sort: '-createdAt',
      },
      EVENT_ID,
      PARTICIPANT_ID,
    );

    expect(query).toEqual({
      eventId: EVENT_ID,
      participantId: PARTICIPANT_ID,
      status: ['INVALID'],
      reason: ['DUPLICATE'],
      source: ['INGESTION_API'],
      from: '2026-03-01T00:00:00.000Z',
      to: '2026-04-01T00:00:00.000Z',
      sort: '-createdAt',
    });
  });

  it('drops invalid event and participant identifiers', () => {
    const query = toCheckInQuery(
      {
        status: '',
        reason: '',
        source: '',
        from: '',
        to: '',
        sort: '-checkedInAt',
      },
      'not-a-uuid',
      '',
    );

    expect(query.eventId).toBeUndefined();
    expect(query.participantId).toBeUndefined();
    expect(query.status).toBeUndefined();
    expect(query.reason).toBeUndefined();
    expect(query.source).toBeUndefined();
  });

  it('detects an inverted date range', () => {
    expect(
      isCheckInFilterRangeInvalid({
        status: '',
        reason: '',
        source: '',
        from: '2026-03-02',
        to: '2026-03-01',
        sort: '-checkedInAt',
      }),
    ).toBe(true);
    expect(
      isCheckInFilterRangeInvalid({
        status: '',
        reason: '',
        source: '',
        from: '2026-03-01',
        to: '2026-03-02',
        sort: '-checkedInAt',
      }),
    ).toBe(false);
  });
});
