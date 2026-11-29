import type {
  EventStatus,
  EventType,
  ExportFormat,
  ExportStatus,
  ReportType,
} from '@/types/domain';

export const REPORT_MODES = ['current', 'historical', 'dedicated'] as const;

export type ReportMode = (typeof REPORT_MODES)[number];

export type ReportGeoLevel = 'country' | 'region' | 'city';

export const REPORT_MODE_LABELS: Record<ReportMode, string> = {
  current: 'Périmètre actuel',
  historical: 'Historique',
  dedicated: 'Événement dédié',
};

export const ACTIVE_EXPORT_STATUSES: ExportStatus[] = ['PENDING', 'PROCESSING'];

export interface ReportCatalogEntry {
  code: ReportType;
  name: string;
  description: string;
  formats: ExportFormat[];
}

export interface ExportParametersView {
  eventIds?: string[];
  eventType?: EventType;
  mode?: ReportMode;
  eventStatuses?: EventStatus[];
  from?: string;
  to?: string;
  geoLevel?: ReportGeoLevel;
}

export interface ExportView {
  id: string;
  reportType: ReportType;
  format: ExportFormat;
  status: ExportStatus;
  pseudonymized: boolean;
  parameters: ExportParametersView;
  fileSizeBytes: number | null;
  expiresAt: string | null;
  generatedAt: string | null;
  downloadedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface CreateExportPayload {
  reportType: ReportType;
  format: ExportFormat;
  parameters: ExportParametersView;
}

export interface ExportListQuery {
  limit: number;
  cursor?: string;
  reportType?: ReportType;
  status?: ExportStatus;
}

export function isActiveExportStatus(status: ExportStatus): boolean {
  return ACTIVE_EXPORT_STATUSES.includes(status);
}
