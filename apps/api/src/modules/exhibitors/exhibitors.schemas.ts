import { z } from 'zod';

export const BOOTH_STATUSES = ['AVAILABLE', 'RESERVED', 'UNAVAILABLE'] as const;
export const RESERVATION_STATUSES = ['ACTIVE', 'RELEASED'] as const;

const decimalSchema = z
  .string()
  .regex(/^\d{1,10}(?:\.\d{1,2})?$/, 'Must be a valid positive monetary amount.')
  .optional();

export const exhibitorParamsSchema = z.object({ exhibitorId: z.string().uuid() }).strict();
export const boothParamsSchema = z
  .object({ eventId: z.string().uuid(), boothId: z.string().uuid() })
  .strict();
export const reservationParamsSchema = z.object({ reservationId: z.string().uuid() }).strict();
export const eventParamsSchema = z.object({ eventId: z.string().uuid() }).strict();

export const exhibitorListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(512).optional(),
    eventId: z.string().uuid().optional(),
    q: z.string().trim().max(150).optional(),
    sort: z.enum(['name', '-name', 'createdAt', '-createdAt']).default('name'),
  })
  .strict();

export const boothListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(512).optional(),
    status: z.enum(BOOTH_STATUSES).optional(),
    zone: z.string().trim().max(100).optional(),
    q: z.string().trim().max(50).optional(),
    sort: z.enum(['code', '-code', 'createdAt', '-createdAt']).default('code'),
  })
  .strict();

export const reservationListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(512).optional(),
    status: z.enum(RESERVATION_STATUSES).optional(),
    exhibitorId: z.string().uuid().optional(),
  })
  .strict();

export const createExhibitorBodySchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    contactName: z.string().trim().max(150).nullable().optional(),
    email: z.string().trim().email().max(320).nullable().optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    website: z.string().trim().url().max(255).nullable().optional(),
    description: z.string().trim().max(10_000).nullable().optional(),
  })
  .strict();

export const updateExhibitorBodySchema = createExhibitorBodySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const createBoothBodySchema = z
  .object({
    code: z.string().trim().min(1).max(50),
    zone: z.string().trim().max(100).nullable().optional(),
    areaSqm: z
      .string()
      .regex(/^\d{1,6}(?:\.\d{1,2})?$/, 'Area must be a positive decimal.')
      .nullable()
      .optional(),
    status: z.enum(BOOTH_STATUSES).optional(),
    priceAmount: decimalSchema.nullable().optional(),
  })
  .strict();

export const updateBoothBodySchema = createBoothBodySchema.partial().refine((value) => {
  return Object.keys(value).length > 0;
});

export const createReservationBodySchema = z
  .object({
    boothId: z.string().uuid(),
    exhibitorId: z.string().uuid(),
    priceAmount: decimalSchema.nullable().optional(),
  })
  .strict();

export type CreateExhibitorBody = z.infer<typeof createExhibitorBodySchema>;
export type UpdateExhibitorBody = z.infer<typeof updateExhibitorBodySchema>;
export type CreateBoothBody = z.infer<typeof createBoothBodySchema>;
export type UpdateBoothBody = z.infer<typeof updateBoothBodySchema>;
export type CreateReservationBody = z.infer<typeof createReservationBodySchema>;

export type ExhibitorListQuery = z.infer<typeof exhibitorListQuerySchema>;
export type BoothListQuery = z.infer<typeof boothListQuerySchema>;
export type ReservationListQuery = z.infer<typeof reservationListQuerySchema>;
export type ExhibitorParams = z.infer<typeof exhibitorParamsSchema>;
export type BoothParams = z.infer<typeof boothParamsSchema>;
export type ReservationParams = z.infer<typeof reservationParamsSchema>;
