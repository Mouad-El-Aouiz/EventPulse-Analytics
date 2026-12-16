import type {
  Booth,
  BoothReservation,
  Exhibitor,
  Prisma,
  PrismaClient,
  ReservationStatus,
} from '@prisma/client';
import type { DatabaseClient } from '../../shared/database/database-client.js';

export interface ExhibitorCreateData {
  organizationId: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
}

export interface BoothCreateData {
  organizationId: string;
  eventId: string;
  code: string;
  zone: string | null;
  areaSqm: string | null;
  status: 'AVAILABLE' | 'RESERVED' | 'UNAVAILABLE';
  priceAmount: string | null;
  currency: 'EUR';
}

function exhibitorCursorWhere(
  sort: 'name' | '-name' | 'createdAt' | '-createdAt',
  cursor: { value: string; id: string },
): Prisma.ExhibitorWhereInput {
  const ascending = !sort.startsWith('-');
  const field = sort.replace(/^-/, '');

  if (field === 'createdAt') {
    const value = new Date(cursor.value);
    return ascending
      ? { OR: [{ createdAt: { gt: value } }, { createdAt: value, id: { gt: cursor.id } }] }
      : { OR: [{ createdAt: { lt: value } }, { createdAt: value, id: { lt: cursor.id } }] };
  }

  return ascending
    ? { OR: [{ name: { gt: cursor.value } }, { name: cursor.value, id: { gt: cursor.id } }] }
    : { OR: [{ name: { lt: cursor.value } }, { name: cursor.value, id: { lt: cursor.id } }] };
}

export class ExhibitorsRepository {
  constructor(private readonly client: PrismaClient) {}

  async listExhibitorCandidates(
    organizationId: string,
    options: {
      sort: 'name' | '-name' | 'createdAt' | '-createdAt';
      limit: number;
      cursor: { value: string; id: string } | null;
      q?: string;
    },
  ): Promise<Exhibitor[]> {
    const conditions: Prisma.ExhibitorWhereInput[] = [{ deletedAt: null }];
    if (options.q) conditions.push({ name: { contains: options.q, mode: 'insensitive' } });
    if (options.cursor) conditions.push(exhibitorCursorWhere(options.sort, options.cursor));

    const descending = options.sort.startsWith('-');
    const field = options.sort.replace(/^-/, '');
    const order: Prisma.ExhibitorOrderByWithRelationInput =
      field === 'createdAt'
        ? { createdAt: descending ? 'desc' : 'asc' }
        : { name: descending ? 'desc' : 'asc' };

    return this.client.exhibitor.findMany({
      where: {
        organizationId,
        deletedAt: null,
        AND: conditions,
      },
      orderBy: [order, { id: descending ? 'desc' : 'asc' }],
      take: options.limit + 1,
    });
  }

  async listExhibitors(
    organizationId: string,
    options: {
      sort: 'name' | '-name' | 'createdAt' | '-createdAt';
      limit: number;
      cursor: { value: string; id: string } | null;
      q?: string;
      eventId?: string;
    },
  ): Promise<Exhibitor[]> {
    const conditions: Prisma.ExhibitorWhereInput[] = [{ deletedAt: null }];
    if (options.q) conditions.push({ name: { contains: options.q, mode: 'insensitive' } });
    if (options.eventId) {
      conditions.push({
        reservations: {
          some: { organizationId, eventId: options.eventId, status: 'ACTIVE' },
        },
      });
    }
    if (options.cursor) conditions.push(exhibitorCursorWhere(options.sort, options.cursor));

    const descending = options.sort.startsWith('-');
    const field = options.sort.replace(/^-/, '');
    const order: Prisma.ExhibitorOrderByWithRelationInput =
      field === 'createdAt'
        ? { createdAt: descending ? 'desc' : 'asc' }
        : { name: descending ? 'desc' : 'asc' };

    return this.client.exhibitor.findMany({
      where: { organizationId, AND: conditions },
      orderBy: [order, { id: descending ? 'desc' : 'asc' }],
      take: options.limit + 1,
    });
  }

  findExhibitor(organizationId: string, id: string, tx: DatabaseClient = this.client) {
    return tx.exhibitor.findFirst({
      where: { id, organizationId, deletedAt: null },
    });
  }

  createExhibitor(data: ExhibitorCreateData, tx: DatabaseClient = this.client) {
    return tx.exhibitor.create({ data });
  }

  updateExhibitor(
    organizationId: string,
    id: string,
    data: Prisma.ExhibitorUpdateInput,
    tx: DatabaseClient = this.client,
  ) {
    return tx.exhibitor.update({ where: { id, organizationId }, data });
  }

  countActiveExhibitorReservations(
    organizationId: string,
    exhibitorId: string,
    tx: DatabaseClient = this.client,
  ) {
    return tx.boothReservation.count({
      where: { organizationId, exhibitorId, status: 'ACTIVE' },
    });
  }

  findEvent(organizationId: string, eventId: string, tx: DatabaseClient = this.client) {
    return tx.event.findFirst({ where: { id: eventId, organizationId, deletedAt: null } });
  }

  listBooths(
    organizationId: string,
    eventId: string,
    options: {
      sort: 'code' | '-code' | 'createdAt' | '-createdAt';
      limit: number;
      cursor: { value: string; id: string } | null;
      status?: 'AVAILABLE' | 'RESERVED' | 'UNAVAILABLE';
      zone?: string;
      q?: string;
    },
  ): Promise<Booth[]> {
    const conditions: Prisma.BoothWhereInput[] = [{ deletedAt: null }];
    if (options.status) conditions.push({ status: options.status });
    if (options.zone) conditions.push({ zone: { equals: options.zone } });
    if (options.q) conditions.push({ code: { contains: options.q, mode: 'insensitive' } });
    if (options.cursor) {
      const descending = options.sort.startsWith('-');
      const field = options.sort.replace(/^-/, '');
      if (field === 'createdAt') {
        const value = new Date(options.cursor.value);
        conditions.push(
          descending
            ? {
                OR: [
                  { createdAt: { lt: value } },
                  { createdAt: value, id: { lt: options.cursor.id } },
                ],
              }
            : {
                OR: [
                  { createdAt: { gt: value } },
                  { createdAt: value, id: { gt: options.cursor.id } },
                ],
              },
        );
      } else {
        conditions.push(
          descending
            ? {
                OR: [
                  { code: { lt: options.cursor.value } },
                  { code: options.cursor.value, id: { lt: options.cursor.id } },
                ],
              }
            : {
                OR: [
                  { code: { gt: options.cursor.value } },
                  { code: options.cursor.value, id: { gt: options.cursor.id } },
                ],
              },
        );
      }
    }

    const descending = options.sort.startsWith('-');
    const field = options.sort.replace(/^-/, '');
    const order: Prisma.BoothOrderByWithRelationInput =
      field === 'createdAt'
        ? { createdAt: descending ? 'desc' : 'asc' }
        : { code: descending ? 'desc' : 'asc' };

    return this.client.booth.findMany({
      where: { organizationId, eventId, AND: conditions },
      orderBy: [order, { id: descending ? 'desc' : 'asc' }],
      take: options.limit + 1,
    });
  }

  findBooth(
    organizationId: string,
    eventId: string,
    boothId: string,
    tx: DatabaseClient = this.client,
  ) {
    return tx.booth.findFirst({
      where: { id: boothId, eventId, organizationId, deletedAt: null },
    });
  }

  createBooth(data: BoothCreateData, tx: DatabaseClient = this.client) {
    return tx.booth.create({ data });
  }

  updateBooth(
    organizationId: string,
    boothId: string,
    data: Prisma.BoothUpdateInput,
    tx: DatabaseClient = this.client,
  ) {
    return tx.booth.update({ where: { id: boothId, organizationId }, data });
  }

  countActiveBoothReservations(
    organizationId: string,
    boothId: string,
    tx: DatabaseClient = this.client,
  ) {
    return tx.boothReservation.count({
      where: { organizationId, boothId, status: 'ACTIVE' },
    });
  }

  listReservations(
    organizationId: string,
    eventId: string,
    options: {
      limit: number;
      cursor: { value: string; id: string } | null;
      status?: ReservationStatus;
      exhibitorId?: string;
    },
  ): Promise<BoothReservation[]> {
    const conditions: Prisma.BoothReservationWhereInput[] = [];
    if (options.status) conditions.push({ status: options.status });
    if (options.exhibitorId) conditions.push({ exhibitorId: options.exhibitorId });
    if (options.cursor) {
      const value = new Date(options.cursor.value);
      conditions.push({
        OR: [{ reservedAt: { lt: value } }, { reservedAt: value, id: { lt: options.cursor.id } }],
      });
    }

    return this.client.boothReservation.findMany({
      where: { organizationId, eventId, AND: conditions },
      orderBy: [{ reservedAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
    });
  }

  findReservation(organizationId: string, reservationId: string, tx: DatabaseClient = this.client) {
    return tx.boothReservation.findFirst({
      where: { id: reservationId, organizationId },
    });
  }

  createReservation(
    data: {
      organizationId: string;
      eventId: string;
      boothId: string;
      exhibitorId: string;
      priceAmount: string | null;
      currency: 'EUR';
      createdByUserId: string;
    },
    tx: DatabaseClient = this.client,
  ) {
    return tx.boothReservation.create({ data });
  }

  releaseReservation(
    organizationId: string,
    reservationId: string,
    releasedAt: Date,
    tx: DatabaseClient = this.client,
  ) {
    return tx.boothReservation.update({
      where: { id: reservationId, organizationId },
      data: { status: 'RELEASED', releasedAt },
    });
  }
}
