import type {
  DuplicateStrategy,
  Event,
  Import,
  ImportFormat,
  ImportStatus,
  ImportType,
  Participant,
  Prisma,
  PrismaClient,
  Transaction,
} from '@prisma/client';
import type { DatabaseClient } from '../../shared/database/database-client.js';
import type { ImportListOptions } from './imports.types.js';

export interface ImportCreateData {
  organizationId: string;
  eventId: string | null;
  type: ImportType;
  format: ImportFormat;
  idempotencyKey: string;
  duplicateStrategy: DuplicateStrategy;
  originalFilename: string;
  storageKey: string;
  previewMetadata: Prisma.InputJsonValue;
  createdByUserId: string;
}

export interface ImportUpdateData {
  status?: ImportStatus;
  totalRows?: number;
  processedRows?: number;
  successRows?: number;
  errorRows?: number;
  previewMetadata?: Prisma.InputJsonValue;
  storageKey?: string | null;
  errorReportKey?: string | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export class ImportsRepository {
  constructor(private readonly client: PrismaClient) { }

  create(data: ImportCreateData): Promise<Import> {
    return this.client.import.create({ data });
  }

  findById(
    organizationId: string,
    importId: string,
    tx: DatabaseClient = this.client,
  ): Promise<Import | null> {
    return tx.import.findFirst({ where: { id: importId, organizationId } });
  }

  findByIdUnscoped(importId: string): Promise<Import | null> {
    return this.client.import.findUnique({ where: { id: importId } });
  }

  delete(organizationId: string, importId: string): Promise<void> {
    return this.client.import
      .delete({ where: { id: importId, organizationId } })
      .then(() => undefined);
  }

  findByIdempotencyKey(organizationId: string, idempotencyKey: string): Promise<Import | null> {
    return this.client.import.findUnique({
      where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
    });
  }

  findEvent(
    organizationId: string,
    eventId: string,
    tx: DatabaseClient = this.client,
  ): Promise<Event | null> {
    return tx.event.findFirst({ where: { id: eventId, organizationId, deletedAt: null } });
  }

  list(organizationId: string, options: ImportListOptions): Promise<Import[]> {
    const conditions: Prisma.ImportWhereInput[] = [];

    if (options.filters.type !== undefined) {
      conditions.push({ type: options.filters.type });
    }

    if (options.filters.status !== undefined) {
      conditions.push({ status: options.filters.status });
    }

    if (options.filters.managerMembershipId !== undefined) {
      conditions.push({
        event: {
          managerMembershipId: options.filters.managerMembershipId,
          deletedAt: null,
        },
      });
    } else if (options.filters.eventId !== undefined) {
      conditions.push({ eventId: options.filters.eventId });
    }

    if (options.cursor !== null) {
      conditions.push({
        OR: [
          { createdAt: { lt: options.cursor.value } },
          { createdAt: options.cursor.value, id: { lt: options.cursor.id } },
        ],
      });
    }

    return this.client.import.findMany({
      where: { organizationId, AND: conditions },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
    });
  }

  update(
    organizationId: string,
    importId: string,
    data: ImportUpdateData,
    tx: DatabaseClient = this.client,
  ): Promise<Import> {
    return tx.import.update({ where: { id: importId, organizationId }, data });
  }

  findPurgeableFiles(
    cutoff: Date,
    limit: number,
    cursor: { completedAt: Date; id: string } | null = null,
  ): Promise<
    Array<
      Pick<Import, 'id' | 'organizationId' | 'storageKey' | 'errorReportKey'> & {
        completedAt: Date;
      }
    >
  > {
    const conditions: Prisma.ImportWhereInput[] = [
      {
        OR: [
          { storageKey: { not: null } },
          { errorReportKey: { not: null } },
        ],
      },
    ];

    if (cursor !== null) {
      conditions.push({
        OR: [
          { completedAt: { gt: cursor.completedAt } },
          {
            completedAt: cursor.completedAt,
            id: { gt: cursor.id },
          },
        ],
      });
    }

    return this.client.import
      .findMany({
        where: {
          status: { in: ['COMPLETED', 'FAILED'] },
          completedAt: { lt: cutoff },
          AND: conditions,
        },
        select: {
          id: true,
          organizationId: true,
          storageKey: true,
          errorReportKey: true,
          completedAt: true,
        },
        orderBy: [{ completedAt: 'asc' }, { id: 'asc' }],
        take: limit,
      })
      .then((records) =>
        records.flatMap((record) =>
          record.completedAt === null
            ? []
            : [{ ...record, completedAt: record.completedAt }],
        ),
      );
  }

  async claimForProcessing(
    organizationId: string,
    importId: string,
    now: Date,
    tx: DatabaseClient = this.client,
  ): Promise<boolean> {
    const result = await tx.import.updateMany({
      where: {
        id: importId,
        organizationId,
        status: { in: ['PENDING', 'PROCESSING'] },
      },
      data: { status: 'PROCESSING', startedAt: now, errorCode: null, errorMessage: null },
    });

    return result.count === 1;
  }

  findParticipantsByEmails(
    organizationId: string,
    emails: readonly string[],
    tx: DatabaseClient = this.client,
  ): Promise<Participant[]> {
    if (emails.length === 0) {
      return Promise.resolve([]);
    }

    return tx.participant.findMany({
      where: {
        organizationId,
        email: { in: [...emails] },
        deletedAt: null,
        erasedAt: null,
      },
      take: emails.length * 2,
    });
  }

  findMergedParticipantsByEmail(
    organizationId: string,
    email: string,
    tx: DatabaseClient = this.client,
  ): Promise<Participant[]> {
    return tx.participant.findMany({
      where: {
        organizationId,
        email,
        deletedAt: null,
        erasedAt: null,
        mergedIntoParticipantId: { not: null },
      },
      take: 2,
    });
  }

  findParticipantById(
    organizationId: string,
    participantId: string,
    tx: DatabaseClient = this.client,
  ): Promise<Participant | null> {
    return tx.participant.findFirst({
      where: {
        id: participantId,
        organizationId,
        deletedAt: null,
        erasedAt: null,
        mergedIntoParticipantId: null,
      },
    });
  }

  findTicketsByName(
    organizationId: string,
    eventId: string,
    name: string,
    tx: DatabaseClient = this.client,
  ) {
    return tx.ticket.findMany({
      where: {
        organizationId,
        eventId,
        name: { equals: name, mode: 'insensitive' },
        deletedAt: null,
      },
      take: 2,
    });
  }

  findRegistrationsForParticipant(
    organizationId: string,
    eventId: string,
    participantId: string,
    tx: DatabaseClient = this.client,
  ) {
    return tx.registration.findMany({
      where: { organizationId, eventId, participantId, deletedAt: null },
      take: 2,
    });
  }

  findRegistrationsByEmails(
    organizationId: string,
    eventId: string,
    emails: readonly string[],
    tx: DatabaseClient = this.client,
  ) {
    if (emails.length === 0) {
      return Promise.resolve([]);
    }

    return tx.registration.findMany({
      where: {
        organizationId,
        eventId,
        deletedAt: null,
        participant: { email: { in: [...emails] }, deletedAt: null, erasedAt: null },
      },
      select: { participantId: true, participant: { select: { email: true } } },
    });
  }

  findValidCheckInParticipantIds(
    organizationId: string,
    eventId: string,
    participantIds: readonly string[],
    tx: DatabaseClient = this.client,
  ): Promise<string[]> {
    if (participantIds.length === 0) {
      return Promise.resolve([]);
    }

    return tx.checkIn
      .findMany({
        where: {
          organizationId,
          eventId,
          participantId: { in: [...participantIds] },
          status: 'VALID',
        },
        select: { participantId: true },
        distinct: ['participantId'],
      })
      .then((rows) =>
        rows.flatMap((row) => (row.participantId === null ? [] : [row.participantId])),
      );
  }

  findTicketTransactionsForRegistrations(
    organizationId: string,
    registrationIds: readonly string[],
    tx: DatabaseClient = this.client,
  ): Promise<Transaction[]> {
    if (registrationIds.length === 0) {
      return Promise.resolve([]);
    }

    return tx.transaction.findMany({
      where: {
        organizationId,
        type: 'TICKET',
        registrationId: { in: [...registrationIds] },
      },
    });
  }

  findBoothTransactionsForReservations(
    organizationId: string,
    boothReservationIds: readonly string[],
    tx: DatabaseClient = this.client,
  ): Promise<Transaction[]> {
    if (boothReservationIds.length === 0) {
      return Promise.resolve([]);
    }

    return tx.transaction.findMany({
      where: {
        organizationId,
        type: 'BOOTH',
        boothReservationId: { in: [...boothReservationIds] },
      },
    });
  }

  async lock(tx: DatabaseClient, key: string): Promise<void> {
    // pg_advisory_xact_lock returns void, which Prisma cannot deserialize;
    // cast it to text while keeping the transaction-scoped lock semantics.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))::text`;
  }
}
