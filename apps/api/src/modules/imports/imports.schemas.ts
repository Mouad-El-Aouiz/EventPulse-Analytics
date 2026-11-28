import { z } from 'zod';

export const IMPORT_TYPES = ['PARTICIPANTS', 'REGISTRATIONS', 'CHECKINS', 'PAYMENTS'] as const;
export const IMPORT_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] as const;
export const DUPLICATE_STRATEGIES = ['SKIP', 'UPDATE', 'ERROR'] as const;

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

export const importUploadFieldsSchema = z
  .object({
    type: z.enum(IMPORT_TYPES),
    eventId: z.string().uuid().optional(),
    duplicateStrategy: z.enum(DUPLICATE_STRATEGIES).default('SKIP'),
    dryRun: booleanString,
  })
  .strict();

export const importParamsSchema = z
  .object({
    importId: z.string().uuid(),
  })
  .strict();

export const importErrorParamsSchema = z
  .object({
    importId: z.string().uuid(),
  })
  .strict();

export const importListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(512).optional(),
    type: z.enum(IMPORT_TYPES).optional(),
    status: z.enum(IMPORT_STATUSES).optional(),
    eventId: z.string().uuid().optional(),
  })
  .strict();

export const signedContentQuerySchema = z
  .object({
    expires: z.coerce.number().int().positive(),
    signature: z.string().min(1).max(128),
  })
  .strict();

export type ImportUploadFields = z.infer<typeof importUploadFieldsSchema>;
export type ImportListQuery = z.infer<typeof importListQuerySchema>;
export type ImportParams = z.infer<typeof importParamsSchema>;
export type SignedContentQuery = z.infer<typeof signedContentQuerySchema>;
