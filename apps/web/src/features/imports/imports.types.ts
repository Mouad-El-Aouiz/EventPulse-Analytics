import type { DuplicateStrategy, ImportStatus, ImportType } from '@/types/domain';

export type ImportFormat = 'CSV' | 'XLSX';

export const IMPORT_FORMAT_LABELS: Record<ImportFormat, string> = {
  CSV: 'CSV',
  XLSX: 'Excel',
};

export const ACTIVE_IMPORT_STATUSES: ImportStatus[] = ['PENDING', 'PROCESSING'];

export const EVENT_REQUIRED_IMPORT_TYPES: ImportType[] = ['REGISTRATIONS', 'CHECKINS', 'PAYMENTS'];

export function isActiveImportStatus(status: ImportStatus): boolean {
  return ACTIVE_IMPORT_STATUSES.includes(status);
}

export function requiresEvent(type: ImportType): boolean {
  return EVENT_REQUIRED_IMPORT_TYPES.includes(type);
}

export interface ImportFieldError {
  column: string;
  code: string;
  message: string;
}

export interface ImportPreviewError extends ImportFieldError {
  rowNumber: number;
}

export interface ImportPreviewResult {
  type: ImportType;
  delimiter: ',' | ';';
  columns: string[];
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  duplicateCheckLimited: boolean;
  headerErrors: ImportFieldError[];
  errors: ImportPreviewError[];
  truncated: boolean;
  sampleRows: Array<{ rowNumber: number; values: Record<string, string> }>;
}

export interface ImportPreviewMetadata {
  delimiter?: ',' | ';';
  columns?: string[];
  totalRows?: number;
  createdRows?: number;
  updatedRows?: number;
  skippedRows?: number;
  invalidRows?: number;
  errorRows?: number;
}

export interface ImportView {
  id: string;
  eventId: string | null;
  type: ImportType;
  format: ImportFormat;
  status: ImportStatus;
  duplicateStrategy: DuplicateStrategy;
  originalFilename: string;
  totalRows: number;
  processedRows: number;
  successRows: number;
  errorRows: number;
  hasErrorReport: boolean;
  previewMetadata: ImportPreviewMetadata | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface ImportUploadFields {
  type: ImportType;
  eventId?: string;
  duplicateStrategy: DuplicateStrategy;
}

export interface ImportListQuery {
  limit: number;
  cursor?: string;
  type?: ImportType;
  status?: ImportStatus;
  eventId?: string;
}
