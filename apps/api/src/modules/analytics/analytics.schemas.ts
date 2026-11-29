import { z } from 'zod';
import { GEO_LEVELS } from './analytics.types.js';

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

const csv = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === 'string'
        ? value
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : value,
    z.array(schema).min(1),
  );

const analyticsQueryBaseSchema = z
  .object({
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    eventIds: csv(z.string().uuid()).optional(),
    eventType: z.enum(EVENT_TYPES).optional(),
    mode: z.enum(ANALYTICS_MODES).optional(),
    eventStatuses: csv(z.enum(EVENT_STATUSES)).optional(),
    compare: z
      .enum(['previous'])
      .optional()
      .transform((value) => value === 'previous'),
    geoLevel: z.enum(GEO_LEVELS).default('country'),
  })
  .strict();

function validatePeriod(value: { from?: Date; to?: Date }, ctx: z.RefinementCtx): void {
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
}

export const analyticsQuerySchema = analyticsQueryBaseSchema.superRefine(validatePeriod);

export const analyticsEventParamsSchema = z
  .object({
    eventId: z.string().uuid(),
  })
  .strict();

export const advancedQuerySchema = analyticsQueryBaseSchema
  .extend({
    kpis: csv(z.string().min(1).max(16)).optional(),
  })
  .superRefine(validatePeriod);

export const compareQuerySchema = analyticsQuerySchema;

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
export type AnalyticsEventParams = z.infer<typeof analyticsEventParamsSchema>;
export type AdvancedQuery = z.infer<typeof advancedQuerySchema>;
