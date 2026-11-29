import type { ExportStatus, ReportType } from '@/types/domain';
import { EXPORT_STATUSES_REPORT, REPORT_TYPES } from './report-values';
import type { ExportListQuery } from '../reports.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ExportListFilters {
  reportType: ReportType | '';
  status: ExportStatus | '';
}

export const EMPTY_EXPORT_FILTERS: ExportListFilters = {
  reportType: '',
  status: '',
};

export function isValidReportUuid(value: string): boolean {
  return UUID.test(value);
}

export function readExportListFilters(params: URLSearchParams): ExportListFilters {
  const reportType = params.get('reportType') ?? '';
  const status = params.get('status') ?? '';

  return {
    reportType: REPORT_TYPES.includes(reportType as ReportType) ? (reportType as ReportType) : '',
    status: EXPORT_STATUSES_REPORT.includes(status as ExportStatus) ? (status as ExportStatus) : '',
  };
}

export function writeExportListFilters(
  filters: ExportListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);
  params.delete('reportType');
  params.delete('status');

  if (filters.reportType !== '') {
    params.set('reportType', filters.reportType);
  }

  if (filters.status !== '') {
    params.set('status', filters.status);
  }

  return params;
}

export function toExportListQuery(
  filters: ExportListFilters,
): Omit<ExportListQuery, 'limit' | 'cursor'> {
  return {
    reportType: filters.reportType === '' ? undefined : filters.reportType,
    status: filters.status === '' ? undefined : filters.status,
  };
}
