import type { EventStatus, EventType, ExportStatus, ReportType } from '@/types/domain';

export const REPORT_TYPES: ReportType[] = [
  'EVENT_PERFORMANCE',
  'FINANCIAL',
  'ATTENDANCE',
  'EXHIBITORS',
  'EVENT_COMPARISON',
];

export const EXPORT_STATUSES_REPORT: ExportStatus[] = [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'EXPIRED',
];

export const EVENT_TYPES_REPORT: EventType[] = [
  'EXHIBITION',
  'CONFERENCE',
  'WORKSHOP',
  'TRADE_SHOW',
  'OTHER',
];

export const EVENT_STATUSES_REPORT: EventStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'ARCHIVED',
  'CANCELLED',
];
