import type {
  DuplicateStrategy,
  Import,
  ImportFormat,
  ImportStatus,
  ImportType,
  Prisma,
} from '@prisma/client';
import type { ImportFieldError } from './import-schema.js';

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
  previewMetadata: Prisma.JsonValue | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
}

export function toImportView(record: Import): ImportView {
  return {
    id: record.id,
    eventId: record.eventId,
    type: record.type,
    format: record.format,
    status: record.status,
    duplicateStrategy: record.duplicateStrategy,
    originalFilename: record.originalFilename,
    totalRows: record.totalRows,
    processedRows: record.processedRows,
    successRows: record.successRows,
    errorRows: record.errorRows,
    hasErrorReport: record.errorReportKey !== null,
    previewMetadata: record.previewMetadata,
    errorCode: record.errorCode,
    errorMessage: record.errorMessage,
    createdAt: record.createdAt,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
  };
}

export interface ImportListFilters {
  type?: ImportType;
  status?: ImportStatus;
  eventId?: string;
  managerMembershipId?: string;
}

export interface ImportListOptions {
  filters: ImportListFilters;
  limit: number;
  cursor: { value: Date; id: string } | null;
}

export interface ImportPreviewError {
  rowNumber: number;
  column: string;
  code: string;
  message: string;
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
