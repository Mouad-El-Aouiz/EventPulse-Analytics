import type {
  EventStatus,
  EventType,
  Export,
  ExportFormat,
  ExportStatus,
  ReportType,
  Role,
} from '@prisma/client';
import type { AnalyticsMode, GeoLevel } from '../analytics/analytics.types.js';

export const REPORT_TYPES = [
  'EVENT_PERFORMANCE',
  'FINANCIAL',
  'ATTENDANCE',
  'EXHIBITORS',
  'EVENT_COMPARISON',
] as const;

export const EXPORT_FORMATS = ['CSV', 'XLSX', 'PDF'] as const;

export const EXPORT_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const;

export interface ReportCatalogEntry {
  code: ReportType;
  name: string;
  description: string;
  formats: readonly ExportFormat[];
}

export const REPORT_CATALOG: readonly ReportCatalogEntry[] = [
  {
    code: 'EVENT_PERFORMANCE',
    name: "Performance d'événement",
    description: 'KPI de performance pour un ou plusieurs événements.',
    formats: EXPORT_FORMATS,
  },
  {
    code: 'FINANCIAL',
    name: 'Financier',
    description: 'Revenus, remboursements et répartition des transactions.',
    formats: EXPORT_FORMATS,
  },
  {
    code: 'ATTENDANCE',
    name: 'Fréquentation',
    description: 'Inscriptions, présence, no-show et check-ins invalides.',
    formats: EXPORT_FORMATS,
  },
  {
    code: 'EXHIBITORS',
    name: 'Exposants',
    description: 'Exposants, stands réservés, valeur et occupation.',
    formats: EXPORT_FORMATS,
  },
  {
    code: 'EVENT_COMPARISON',
    name: 'Comparaison inter-événements',
    description: 'Comparaison des KPI principaux entre plusieurs événements.',
    formats: EXPORT_FORMATS,
  },
];

export interface FrozenExportParameters {
  eventIds?: string[];
  eventType?: EventType;
  mode?: AnalyticsMode;
  eventStatuses?: EventStatus[];
  from?: string;
  to?: string;
  geoLevel?: GeoLevel;
  requestedByRole: Role;
  membershipId: string;
  idempotencyKey?: string;
}

export interface ExportView {
  id: string;
  reportType: ReportType;
  format: ExportFormat;
  status: ExportStatus;
  pseudonymized: boolean;
  parameters: Omit<FrozenExportParameters, 'requestedByRole' | 'membershipId' | 'idempotencyKey'>;
  fileSizeBytes: number | null;
  expiresAt: Date | null;
  generatedAt: Date | null;
  downloadedAt: Date | null;
  errorMessage: string | null;
  createdAt: Date;
}

export interface ExportListFilters {
  reportType?: ReportType;
  status?: ExportStatus;
  requestedByUserId?: string | null;
}

export interface ExportListOptions {
  filters: ExportListFilters;
  limit: number;
  cursor: { value: Date; id: string } | null;
}

export interface ExportColumn {
  key: string;
  label: string;
  width: number;
}

export interface ExportSection {
  title: string;
  columns: readonly ExportColumn[];
  rows: Array<Record<string, string | number | null>>;
}

export interface ExportDataset {
  reportType: ReportType;
  organizationName: string;
  period: { from: string; to: string } | null;
  generatedAt: Date;
  pseudonymized: boolean;
  sections: ExportSection[];
}

export function toExportView(record: Export): ExportView {
  const parameters = sanitizeParameters(record.parameters);

  return {
    id: record.id,
    reportType: record.reportType,
    format: record.format,
    status: record.status,
    pseudonymized: record.pseudonymized,
    parameters,
    fileSizeBytes: record.fileSizeBytes === null ? null : Number(record.fileSizeBytes),
    expiresAt: record.expiresAt,
    generatedAt: record.generatedAt,
    downloadedAt: record.downloadedAt,
    errorMessage: record.errorMessage,
    createdAt: record.createdAt,
  };
}

function sanitizeParameters(value: Export['parameters']): ExportView['parameters'] {
  const source = (typeof value === 'object' && value !== null ? value : {}) as Record<
    string,
    unknown
  >;
  const result: ExportView['parameters'] = {};

  if (Array.isArray(source.eventIds)) {
    result.eventIds = source.eventIds.filter((id): id is string => typeof id === 'string');
  }

  if (typeof source.eventType === 'string') {
    result.eventType = source.eventType as ExportView['parameters']['eventType'];
  }

  if (typeof source.mode === 'string') {
    result.mode = source.mode as ExportView['parameters']['mode'];
  }

  if (Array.isArray(source.eventStatuses)) {
    result.eventStatuses = source.eventStatuses.filter(
      (status): status is EventStatus => typeof status === 'string',
    );
  }

  if (typeof source.from === 'string') {
    result.from = source.from;
  }

  if (typeof source.to === 'string') {
    result.to = source.to;
  }

  if (typeof source.geoLevel === 'string') {
    result.geoLevel = source.geoLevel as ExportView['parameters']['geoLevel'];
  }

  return result;
}
