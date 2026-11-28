import { z } from 'zod';
import { GEO_LEVELS } from '../analytics/analytics.types.js';
import { EXPORT_FORMATS, EXPORT_STATUSES, REPORT_TYPES } from './exports.types.js';

const EVENT_TYPES = ['EXHIBITION', 'CONFERENCE', 'WORKSHOP', 'TRADE_SHOW', 'OTHER'] as const;
const EVENT_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'ARCHIVED',
  'CANCELLED',
] as const;
const ANALYTICS_MODES = ['current', 'historical', 'dedicated'] as const;

const dateSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const exportParametersSchema = z
  .object({
    eventIds: z.array(z.string().uuid()).min(1).max(50).optional(),
    eventType: z.enum(EVENT_TYPES).optional(),
    mode: z.enum(ANALYTICS_MODES).optional(),
    eventStatuses: z.array(z.enum(EVENT_STATUSES)).min(1).optional(),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    geoLevel: z.enum(GEO_LEVELS).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if ((value.from === undefined) !== (value.to === undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: '"from" and "to" must be provided together.',
      });
    }

    if (value.from !== undefined && value.to !== undefined && value.from >= value.to) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: '"to" must be greater than "from".',
      });
    }
  });

export const createExportBodySchema = z
  .object({
    reportType: z.enum(REPORT_TYPES),
    format: z.enum(EXPORT_FORMATS),
    parameters: exportParametersSchema.default({}),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.reportType === 'EVENT_COMPARISON' &&
      (value.parameters.eventIds === undefined || value.parameters.eventIds.length < 2)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['parameters', 'eventIds'],
        message: 'An event comparison requires at least two eventIds.',
      });
    }
  });

export const exportParamsSchema = z
  .object({
    exportId: z.string().uuid(),
  })
  .strict();

export const exportListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(512).optional(),
    reportType: z.enum(REPORT_TYPES).optional(),
    status: z.enum(EXPORT_STATUSES).optional(),
  })
  .strict();

export const exportSignedQuerySchema = z
  .object({
    expires: z.coerce.number().int().positive(),
    signature: z.string().min(1).max(128),
  })
  .strict();

export const idempotencyKeySchema = z.string().min(1).max(128);

export type CreateExportBody = z.infer<typeof createExportBodySchema>;
export type ExportListQuery = z.infer<typeof exportListQuerySchema>;
export type ExportParams = z.infer<typeof exportParamsSchema>;
export type ExportSignedQuery = z.infer<typeof exportSignedQuerySchema>;
