import { describe, expect, it } from 'vitest';
import {
  EMPTY_EXPORT_FILTERS,
  isValidReportUuid,
  readExportListFilters,
  toExportListQuery,
  writeExportListFilters,
} from './reports-filters';

const EXPORT_ID = '33333333-3333-4333-8333-333333333333';

describe('report filters', () => {
  it('reads and validates export list filters from the URL', () => {
    expect(
      readExportListFilters(new URLSearchParams({ reportType: 'FINANCIAL', status: 'COMPLETED' })),
    ).toEqual({ reportType: 'FINANCIAL', status: 'COMPLETED' });

    expect(
      readExportListFilters(new URLSearchParams({ reportType: 'UNKNOWN', status: 'DONE' })),
    ).toEqual(EMPTY_EXPORT_FILTERS);
  });

  it('writes filters without discarding unrelated parameters', () => {
    const params = writeExportListFilters(
      { reportType: 'ATTENDANCE', status: '' },
      new URLSearchParams({ page: '2', reportType: 'OLD', status: 'FAILED' }),
    );

    expect(params.get('page')).toBe('2');
    expect(params.get('reportType')).toBe('ATTENDANCE');
    expect(params.has('status')).toBe(false);
  });

  it('converts empty filters to undefined query parameters', () => {
    expect(toExportListQuery(EMPTY_EXPORT_FILTERS)).toEqual({
      reportType: undefined,
      status: undefined,
    });
    expect(toExportListQuery({ reportType: 'EXHIBITORS', status: 'PROCESSING' })).toEqual({
      reportType: 'EXHIBITORS',
      status: 'PROCESSING',
    });
  });

  it('validates export identifiers as UUIDs', () => {
    expect(isValidReportUuid(EXPORT_ID)).toBe(true);
    expect(isValidReportUuid('not-a-uuid')).toBe(false);
    expect(isValidReportUuid('')).toBe(false);
  });
});
