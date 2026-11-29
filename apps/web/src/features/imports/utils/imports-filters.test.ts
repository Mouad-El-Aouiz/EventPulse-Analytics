import { describe, expect, it } from 'vitest';
import {
  EMPTY_IMPORT_FILTERS,
  isValidImportUuid,
  readImportListFilters,
  toImportListQuery,
  writeImportListFilters,
} from './imports-filters';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';

describe('import list filters', () => {
  it('reads valid filters and ignores unsupported values', () => {
    const filters = readImportListFilters(
      new URLSearchParams({ type: 'PAYMENTS', status: 'FAILED', eventId: EVENT_ID }),
    );

    expect(filters).toEqual({ type: 'PAYMENTS', status: 'FAILED', eventId: EVENT_ID });

    expect(
      readImportListFilters(
        new URLSearchParams({ type: 'UNKNOWN', status: 'DONE', eventId: 'invalid' }),
      ),
    ).toEqual(EMPTY_IMPORT_FILTERS);
  });

  it('writes filters into the URL without dropping unrelated parameters', () => {
    const params = writeImportListFilters(
      { type: 'CHECKINS', status: 'COMPLETED', eventId: EVENT_ID },
      new URLSearchParams({ page: '2', type: 'OLD' }),
    );

    expect(params.get('page')).toBe('2');
    expect(params.get('type')).toBe('CHECKINS');
    expect(params.get('status')).toBe('COMPLETED');
    expect(params.get('eventId')).toBe(EVENT_ID);

    const cleared = writeImportListFilters(EMPTY_IMPORT_FILTERS, params);
    expect(cleared.get('type')).toBeNull();
    expect(cleared.get('status')).toBeNull();
    expect(cleared.get('eventId')).toBeNull();
    expect(cleared.get('page')).toBe('2');
  });

  it('converts filters into API query parameters', () => {
    expect(toImportListQuery({ type: 'PARTICIPANTS', status: '', eventId: '' })).toEqual({
      type: 'PARTICIPANTS',
      status: undefined,
      eventId: undefined,
    });
  });

  it('validates UUID identifiers', () => {
    expect(isValidImportUuid(EVENT_ID)).toBe(true);
    expect(isValidImportUuid('event-1')).toBe(false);
    expect(isValidImportUuid('')).toBe(false);
  });
});
