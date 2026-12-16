import type { Logger } from 'pino';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { ActorContext } from '../../shared/types/actor-context.js';
import type { RequestMetadata } from '../../shared/http/request-context.js';
import { forbiddenError } from '../../shared/http/authorization.js';
import { decodeCursor, encodeCursor } from '../../shared/http/cursor.js';
import type { PrismaUnitOfWork } from '../../shared/database/database-client.js';
import type { Page } from '../events/events.service.js';
import { eventNotFoundError } from '../events/events.errors.js';
import {
  boothAlreadyReservedError,
  boothCodeConflictError,
  boothInUseError,
  boothNotFoundError,
  boothReservationNotFoundError,
  boothReservationAlreadyReleasedError,
  boothStatusReservedError,
  boothUnavailableError,
  exhibitorInUseError,
  exhibitorNotFoundError,
  boothConcurrentModificationError
} from './exhibitors.errors.js';
import type { ExhibitorsRepository } from './exhibitors.repository.js';
import type {
  BoothListQuery,
  ExhibitorListQuery,
  ReservationListQuery,
  CreateExhibitorBody,
  UpdateExhibitorBody,
  CreateBoothBody,
  UpdateBoothBody,
  CreateReservationBody,
} from './exhibitors.schemas.js';
import type { BoothView, BoothReservationView, ExhibitorView } from './exhibitors.types.js';

function decimalString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === 'object' && 'toFixed' in value
    ? (value as { toFixed(digits: number): string }).toFixed(2)
    : String(value);
}

function toExhibitorView(item: {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ExhibitorView {
  return item;
}

export interface ExhibitorsServiceOptions {
  repository: ExhibitorsRepository;
  unitOfWork: PrismaUnitOfWork;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
}

export class ExhibitorsService {
  constructor(private readonly options: ExhibitorsServiceOptions) { }

  private assertEventManager(actor: ActorContext, event: { managerMembershipId: string | null }) {
    if (actor.role === 'EVENT_MANAGER' && event.managerMembershipId !== actor.membershipId) {
      throw forbiddenError();
    }
  }

  async list(actor: ActorContext, query: ExhibitorListQuery): Promise<Page<ExhibitorView>> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') {
      throw forbiddenError();
    }

    if (actor.role === 'EVENT_MANAGER' && query.eventId === undefined) {
      throw eventNotFoundError();
    }

    if (actor.role === 'EVENT_MANAGER' && query.eventId !== undefined) {
      const event = await this.options.repository.findEvent(actor.organizationId, query.eventId);
      if (event === null) throw eventNotFoundError();
      this.assertEventManager(actor, event);
    }

    const sort = query.sort;
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);

    const rows = await this.options.repository.listExhibitors(actor.organizationId, {
      sort,
      limit: query.limit,
      cursor,
      q: query.q,
      eventId: query.eventId,
    });

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const last = items.at(-1);

    return {
      items: items.map(toExhibitorView),
      nextCursor:
        hasMore && last
          ? encodeCursor(
            sort.replace(/^-/, '') === 'createdAt' ? last.createdAt : last.name,
            last.id,
          )
          : null,
    };
  }

  async listCandidates(
    actor: ActorContext,
    eventId: string,
    query: ExhibitorListQuery,
  ): Promise<Page<ExhibitorView>> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') {
      throw forbiddenError();
    }

    const event = await this.options.repository.findEvent(actor.organizationId, eventId);

    if (event === null) throw eventNotFoundError();

    this.assertEventManager(actor, event);

    const sort = query.sort;
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);

    const rows = await this.options.repository.listExhibitorCandidates(actor.organizationId, {
      sort,
      limit: query.limit,
      cursor,
      q: query.q,
    });

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const last = items.at(-1);

    return {
      items: items.map(toExhibitorView),
      nextCursor:
        hasMore && last
          ? encodeCursor(
            sort.replace(/^-/, '') === 'createdAt' ? last.createdAt : last.name,
            last.id,
          )
          : null,
    };
  }

  async get(actor: ActorContext, exhibitorId: string): Promise<ExhibitorView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const item = await this.options.repository.findExhibitor(actor.organizationId, exhibitorId);
    if (item === null) throw exhibitorNotFoundError();
    return toExhibitorView(item);
  }

  async create(
    actor: ActorContext,
    body: CreateExhibitorBody,
    metadata: RequestMetadata,
  ): Promise<ExhibitorView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const item = await this.options.repository.createExhibitor({
      organizationId: actor.organizationId,
      name: body.name,
      contactName: body.contactName ?? null,
      email: body.email ?? null,
      phone: body.phone ?? null,
      website: body.website ?? null,
      description: body.description ?? null,
    });
    await this.audit(actor, metadata, 'EXHIBITOR_CREATED', item.id);
    return toExhibitorView(item);
  }

  async update(
    actor: ActorContext,
    exhibitorId: string,
    body: UpdateExhibitorBody,
    metadata: RequestMetadata,
  ): Promise<ExhibitorView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const item = await this.options.repository.findExhibitor(actor.organizationId, exhibitorId);
    if (item === null) throw exhibitorNotFoundError();
    const updated = await this.options.repository.updateExhibitor(
      actor.organizationId,
      exhibitorId,
      body,
    );
    await this.audit(actor, metadata, 'EXHIBITOR_UPDATED', exhibitorId);
    return toExhibitorView(updated);
  }

  async remove(actor: ActorContext, exhibitorId: string, metadata: RequestMetadata): Promise<void> {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') throw forbiddenError();
    await this.options.unitOfWork.run(async (tx) => {
      const item = await this.options.repository.findExhibitor(
        actor.organizationId,
        exhibitorId,
        tx,
      );
      if (item === null) throw exhibitorNotFoundError();
      const active = await this.options.repository.countActiveExhibitorReservations(
        actor.organizationId,
        exhibitorId,
        tx,
      );
      if (active > 0) throw exhibitorInUseError();
      await this.options.repository.updateExhibitor(
        actor.organizationId,
        exhibitorId,
        { deletedAt: this.options.clock.now() },
        tx,
      );
    });
    await this.audit(actor, metadata, 'EXHIBITOR_DELETED', exhibitorId);
  }

  async listBooths(
    actor: ActorContext,
    eventId: string,
    query: BoothListQuery,
  ): Promise<Page<BoothView>> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);
    if (event === null) throw eventNotFoundError();
    this.assertEventManager(actor, event);
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const rows = await this.options.repository.listBooths(actor.organizationId, eventId, {
      sort: query.sort,
      limit: query.limit,
      cursor,
      status: query.status,
      zone: query.zone,
      q: query.q,
    });
    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const last = items.at(-1);
    return {
      items: items.map((item) => this.toBoothView(item)),
      nextCursor:
        hasMore && last
          ? encodeCursor(
            query.sort.replace(/^-/, '') === 'createdAt' ? last.createdAt : last.code,
            last.id,
          )
          : null,
    };
  }

  async getBooth(actor: ActorContext, eventId: string, boothId: string): Promise<BoothView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);
    if (event === null) throw eventNotFoundError();
    this.assertEventManager(actor, event);
    const booth = await this.options.repository.findBooth(actor.organizationId, eventId, boothId);
    if (booth === null) throw boothNotFoundError();
    return this.toBoothView(booth);
  }

  async createBooth(
    actor: ActorContext,
    eventId: string,
    body: CreateBoothBody,
    metadata: RequestMetadata,
  ): Promise<BoothView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);
    if (event === null) throw eventNotFoundError();
    this.assertEventManager(actor, event);
    if (body.status === 'RESERVED') throw boothStatusReservedError();

    try {
      const booth = await this.options.repository.createBooth({
        organizationId: actor.organizationId,
        eventId,
        code: body.code,
        zone: body.zone ?? null,
        areaSqm: body.areaSqm ?? null,
        status: body.status === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE',
        priceAmount: body.priceAmount ?? null,
        currency: 'EUR',
      });
      await this.audit(actor, metadata, 'BOOTH_CREATED', booth.id);
      return this.toBoothView(booth);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === 'P2002'
      ) {
        throw boothCodeConflictError();
      }
      throw error;
    }
  }


  async updateBooth(
    actor: ActorContext,
    eventId: string,
    boothId: string,
    body: UpdateBoothBody,
    metadata: RequestMetadata,
  ): Promise<BoothView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') {
      throw forbiddenError();
    }

    const updated = await this.options.unitOfWork
      .runSerializable(async (tx) => {
        const event = await this.options.repository.findEvent(
          actor.organizationId,
          eventId,
          tx,
        );

        if (event === null) throw eventNotFoundError();
        this.assertEventManager(actor, event);

        const booth = await this.options.repository.findBooth(
          actor.organizationId,
          eventId,
          boothId,
          tx,
        );

        if (booth === null) throw boothNotFoundError();

        if (body.status === 'RESERVED') {
          throw boothStatusReservedError();
        }

        // RESERVED must remain the status while an active reservation exists.
        if (body.status !== undefined) {
          const active = await this.options.repository.countActiveBoothReservations(
            actor.organizationId,
            boothId,
            tx,
          );

          if (active > 0) throw boothInUseError();
        }

        return this.options.repository.updateBooth(
          actor.organizationId,
          boothId,
          body,
          tx,
        );
      })
      .catch((error: unknown) => {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error
        ) {
          const code = (error as { code?: unknown }).code;

          if (code === 'P2002') throw boothCodeConflictError();
          if (code === 'P2034') throw boothConcurrentModificationError();
        }

        throw error;
      });

    await this.audit(actor, metadata, 'BOOTH_UPDATED', boothId);

    return this.toBoothView(updated);
  }


  async removeBooth(
    actor: ActorContext,
    eventId: string,
    boothId: string,
    metadata: RequestMetadata,
  ): Promise<void> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);
    if (event === null) throw eventNotFoundError();
    this.assertEventManager(actor, event);
    await this.options.unitOfWork.run(async (tx) => {
      const booth = await this.options.repository.findBooth(
        actor.organizationId,
        eventId,
        boothId,
        tx,
      );
      if (booth === null) throw boothNotFoundError();
      const active = await this.options.repository.countActiveBoothReservations(
        actor.organizationId,
        boothId,
        tx,
      );
      if (active > 0) throw boothInUseError();
      await this.options.repository.updateBooth(
        actor.organizationId,
        boothId,
        { deletedAt: this.options.clock.now() },
        tx,
      );
    });
    await this.audit(actor, metadata, 'BOOTH_DELETED', boothId);
  }

  async listReservations(
    actor: ActorContext,
    eventId: string,
    query: ReservationListQuery,
  ): Promise<Page<BoothReservationView>> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);
    if (event === null) throw eventNotFoundError();
    this.assertEventManager(actor, event);
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const rows = await this.options.repository.listReservations(actor.organizationId, eventId, {
      limit: query.limit,
      cursor,
      status: query.status,
      exhibitorId: query.exhibitorId,
    });
    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const last = items.at(-1);
    return {
      items: items.map((item) => this.toReservationView(item)),
      nextCursor: hasMore && last ? encodeCursor(last.reservedAt, last.id) : null,
    };
  }

  async createReservation(
    actor: ActorContext,
    eventId: string,
    body: CreateReservationBody,
    metadata: RequestMetadata,
  ): Promise<BoothReservationView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();

    let reservation;
    try {
      reservation = await this.options.unitOfWork.runSerializable(async (tx) => {
        const event = await this.options.repository.findEvent(actor.organizationId, eventId, tx);
        if (event === null) throw eventNotFoundError();
        this.assertEventManager(actor, event);

        const booth = await this.options.repository.findBooth(
          actor.organizationId,
          eventId,
          body.boothId,
          tx,
        );
        if (booth === null) throw boothNotFoundError();
        if (booth.status === 'UNAVAILABLE') throw boothUnavailableError();

        const exhibitor = await this.options.repository.findExhibitor(
          actor.organizationId,
          body.exhibitorId,
          tx,
        );
        if (exhibitor === null) throw exhibitorNotFoundError();

        const active = await this.options.repository.countActiveBoothReservations(
          actor.organizationId,
          booth.id,
          tx,
        );
        if (active > 0) throw boothAlreadyReservedError();

        const created = await this.options.repository.createReservation(
          {
            organizationId: actor.organizationId,
            eventId,
            boothId: booth.id,
            exhibitorId: exhibitor.id,
            priceAmount: body.priceAmount ?? null,
            currency: 'EUR',
            createdByUserId: actor.userId,
          },
          tx,
        );

        await this.options.repository.updateBooth(
          actor.organizationId,
          booth.id,
          { status: 'RESERVED' },
          tx,
        );

        return created;
      });
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? (error as { code?: unknown }).code
          : undefined;

      if (code === 'P2002') {
        throw boothAlreadyReservedError();
      }

      if (code === 'P2034') {
        throw boothConcurrentModificationError();
      }

      throw error;
    }

    await this.audit(actor, metadata, 'BOOTH_RESERVATION_CREATED', reservation.id);
    return this.toReservationView(reservation);
  }

  async getReservation(actor: ActorContext, reservationId: string): Promise<BoothReservationView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const reservation = await this.options.repository.findReservation(
      actor.organizationId,
      reservationId,
    );
    if (reservation === null) throw boothReservationNotFoundError();
    const event = await this.options.repository.findEvent(
      actor.organizationId,
      reservation.eventId,
    );
    if (event === null) throw eventNotFoundError();
    this.assertEventManager(actor, event);
    return this.toReservationView(reservation);
  }

  async releaseReservation(
    actor: ActorContext,
    reservationId: string,
    metadata: RequestMetadata,
  ): Promise<BoothReservationView> {
    if (actor.role === 'ANALYST' || actor.role === 'VIEWER') throw forbiddenError();
    const reservation = await this.options.unitOfWork.runSerializable(async (tx) => {
      const current = await this.options.repository.findReservation(
        actor.organizationId,
        reservationId,
        tx,
      );
      if (current === null) throw boothReservationNotFoundError();
      const event = await this.options.repository.findEvent(
        actor.organizationId,
        current.eventId,
        tx,
      );
      if (event === null) throw eventNotFoundError();
      this.assertEventManager(actor, event);
      if (current.status === 'RELEASED') throw boothReservationAlreadyReleasedError();
      const released = await this.options.repository.releaseReservation(
        actor.organizationId,
        reservationId,
        this.options.clock.now(),
        tx,
      );
      await this.options.repository.updateBooth(
        actor.organizationId,
        current.boothId,
        { status: 'AVAILABLE' },
        tx,
      );
      return released;
    });
    await this.audit(actor, metadata, 'BOOTH_RESERVATION_RELEASED', reservation.id);
    return this.toReservationView(reservation);
  }

  private toBoothView(item: {
    id: string;
    eventId: string;
    code: string;
    zone: string | null;
    areaSqm: unknown;
    status: 'AVAILABLE' | 'RESERVED' | 'UNAVAILABLE';
    priceAmount: unknown;
    currency: string;
    createdAt: Date;
    updatedAt: Date;
  }): BoothView {
    return {
      id: item.id,
      eventId: item.eventId,
      code: item.code,
      zone: item.zone,
      areaSqm: decimalString(item.areaSqm),
      status: item.status,
      priceAmount: decimalString(item.priceAmount),
      currency: item.currency,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  private toReservationView(item: {
    id: string;
    eventId: string;
    boothId: string;
    exhibitorId: string;
    status: 'ACTIVE' | 'RELEASED';
    priceAmount: unknown;
    currency: string;
    reservedAt: Date;
    releasedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): BoothReservationView {
    return {
      id: item.id,
      eventId: item.eventId,
      boothId: item.boothId,
      exhibitorId: item.exhibitorId,
      status: item.status,
      priceAmount: decimalString(item.priceAmount),
      currency: item.currency,
      reservedAt: item.reservedAt,
      releasedAt: item.releasedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  private async audit(
    actor: ActorContext,
    metadata: RequestMetadata,
    actionType: string,
    resourceId: string,
  ): Promise<void> {
    await this.options.audit.record({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      category: 'SENSITIVE_DATA',
      actionType,
      resourceType: 'exhibitor',
      resourceId,
      result: 'SUCCESS',
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
    });
  }
}
