import type { CheckInReason } from '@prisma/client';
import type { Logger } from 'pino';
import { recordAuditBestEffort } from '../../shared/audit/best-effort-audit.js';
import { forbiddenError } from '../../shared/http/authorization.js';
import { cursorInvalidError, decodeCursor, encodeCursor } from '../../shared/http/cursor.js';
import type { RequestMetadata } from '../../shared/http/request-context.js';
import type { Prisma } from '@prisma/client';
import type { PrismaUnitOfWork } from '../../shared/database/database-client.js';
import { lockParticipant } from '../../shared/database/participant-lock.js';
import type { AuditPort } from '../../shared/ports/audit.port.js';
import type { Clock } from '../../shared/ports/clock.port.js';
import type { ActorContext } from '../../shared/types/actor-context.js';
import { eventNotFoundError } from '../events/events.errors.js';
import type { Page } from '../events/events.service.js';
import { evaluateCheckInEligibility } from './check-in-policy.js';
import { checkInEventRequiredError, checkInNotFoundError } from './check-ins.errors.js';
import type { CheckInsRepository } from './check-ins.repository.js';
import type { CheckInListQuery, CreateCheckInBody } from './check-ins.schemas.js';
import {
  toCheckInView,
  type CheckInRecord,
  type CheckInSort,
  type CheckInView,
} from './check-ins.types.js';

interface InvalidCheckInInput {
  reason: CheckInReason;
  eventId: string | null;
  participantId: string | null;
  registrationId: string | null;
  checkedInAt: Date;
  source: CreateCheckInBody['source'];
}

export interface CheckInsServiceOptions {
  repository: CheckInsRepository;
  unitOfWork?: PrismaUnitOfWork;
  audit: AuditPort;
  clock: Clock;
  logger: Logger;
}

function parseSort(value: string): CheckInSort {
  const direction = value.startsWith('-') ? 'desc' : 'asc';
  const field = (direction === 'desc' ? value.slice(1) : value) as CheckInSort['field'];

  return { field, direction };
}

export class CheckInsService {
  constructor(private readonly options: CheckInsServiceOptions) {}

  async list(actor: ActorContext, query: CheckInListQuery): Promise<Page<CheckInView>> {
    const eventId = query.eventId;
    let managerScope: { eventId: string; membershipId: string } | undefined;

    if (actor.role === 'EVENT_MANAGER') {
      if (eventId === undefined) {
        throw checkInEventRequiredError();
      }

      await this.assertManagedEvent(actor, eventId);
      managerScope = { eventId, membershipId: actor.membershipId };
    }

    const sort = parseSort(query.sort);
    const cursor = query.cursor === undefined ? null : decodeCursor(query.cursor);

    if (cursor !== null && Number.isNaN(new Date(cursor.value).getTime())) {
      throw cursorInvalidError();
    }

    const rows = await this.options.repository.list(actor.organizationId, {
      filters: {
        eventId,
        participantId: query.participantId,
        statuses: query.status,
        reasons: query.reason,
        sources: query.source,
        from: query.from,
        to: query.to,
        managerScope,
      },
      sort,
      limit: query.limit,
      cursor,
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page.at(-1);

    return {
      items: page.map(toCheckInView),
      nextCursor:
        hasMore && last !== undefined ? encodeCursor(this.sortValue(last, sort), last.id) : null,
    };
  }

  async get(actor: ActorContext, checkInId: string): Promise<CheckInView> {
    const checkIn = await this.options.repository.findById(actor.organizationId, checkInId);

    if (checkIn === null) {
      throw checkInNotFoundError();
    }

    if (actor.role === 'EVENT_MANAGER') {
      if (checkIn.event === null || checkIn.event.managerMembershipId !== actor.membershipId) {
        throw forbiddenError();
      }
    }

    return toCheckInView(checkIn);
  }

  async create(
    actor: ActorContext,
    body: CreateCheckInBody,
    metadata: RequestMetadata,
  ): Promise<CheckInView> {
    if (this.options.unitOfWork === undefined) {
      return this.createWithTransaction(actor, body, metadata);
    }

    return this.options.unitOfWork.run(async (tx) => {
      await lockParticipant(tx, actor.organizationId, body.participantId);
      return this.createWithTransaction(actor, body, metadata, tx);
    });
  }

  private async createWithTransaction(
    actor: ActorContext,
    body: CreateCheckInBody,
    metadata: RequestMetadata,
    tx?: Prisma.TransactionClient,
  ): Promise<CheckInView> {
    const checkedInAt = body.checkedInAt ?? this.options.clock.now();
    const [participant, event] = await Promise.all([
      this.options.repository.findParticipant(actor.organizationId, body.participantId, tx),
      this.options.repository.findEvent(actor.organizationId, body.eventId, tx),
    ]);

    if (event !== null) {
      this.assertEventManagerScope(actor, event.managerMembershipId);
    }

    if (participant === null) {
      return this.recordInvalid(
        actor,
        metadata,
        {
          reason: 'PARTICIPANT_NOT_FOUND',
          eventId: event?.id ?? null,
          participantId: null,
          registrationId: null,
          checkedInAt,
          source: body.source,
        },
        tx,
      );
    }

    if (event === null) {
      return this.recordInvalid(
        actor,
        metadata,
        {
          reason: 'EVENT_NOT_FOUND',
          eventId: null,
          participantId: participant.id,
          registrationId: null,
          checkedInAt,
          source: body.source,
        },
        tx,
      );
    }

    const registration = await this.options.repository.findRegistration(
      actor.organizationId,
      body.registrationId,
      tx,
    );

    if (
      registration === null ||
      registration.eventId !== event.id ||
      registration.participantId !== participant.id
    ) {
      return this.recordInvalid(
        actor,
        metadata,
        {
          reason: 'REGISTRATION_NOT_FOUND',
          eventId: event.id,
          participantId: participant.id,
          registrationId: null,
          checkedInAt,
          source: body.source,
        },
        tx,
      );
    }

    const hasValidCheckIn = await this.options.repository.hasValidCheckIn(
      actor.organizationId,
      event.id,
      participant.id,
      tx,
    );
    const eligibility = evaluateCheckInEligibility({
      event,
      registrationStatus: registration.status,
      hasValidCheckIn,
      checkedInAt,
    });

    if (eligibility.status === 'INVALID') {
      return this.recordInvalid(
        actor,
        metadata,
        {
          reason: eligibility.reason,
          eventId: event.id,
          participantId: participant.id,
          registrationId: registration.id,
          checkedInAt,
          source: body.source,
        },
        tx,
      );
    }

    const checkIn = await this.options.repository.createValid(
      {
        organizationId: actor.organizationId,
        eventId: event.id,
        participantId: participant.id,
        registrationId: registration.id,
        source: body.source,
        checkedInAt,
        createdByUserId: actor.userId,
      },
      tx,
    );

    if (checkIn === null) {
      return this.recordInvalid(
        actor,
        metadata,
        {
          reason: 'DUPLICATE',
          eventId: event.id,
          participantId: participant.id,
          registrationId: registration.id,
          checkedInAt,
          source: body.source,
        },
        tx,
      );
    }

    await this.audit(actor, metadata, 'CHECK_IN_RECORDED', checkIn.id, 'SUCCESS', {
      source: body.source,
    });

    return toCheckInView(checkIn);
  }

  private async recordInvalid(
    actor: ActorContext,
    metadata: RequestMetadata,
    input: InvalidCheckInInput,
    tx?: Prisma.TransactionClient,
  ): Promise<CheckInView> {
    const checkIn = await this.options.repository.create(
      {
        organizationId: actor.organizationId,
        eventId: input.eventId,
        participantId: input.participantId,
        registrationId: input.registrationId,
        status: 'INVALID',
        reason: input.reason,
        source: input.source,
        checkedInAt: input.checkedInAt,
        createdByUserId: actor.userId,
      },
      tx,
    );

    await this.audit(actor, metadata, 'CHECK_IN_RECORDED', checkIn.id, 'FAILURE', {
      reason: input.reason,
      source: input.source,
    });

    return toCheckInView(checkIn);
  }

  private sortValue(checkIn: CheckInRecord, sort: CheckInSort): string {
    return sort.field === 'createdAt'
      ? checkIn.createdAt.toISOString()
      : checkIn.checkedInAt.toISOString();
  }

  private async assertManagedEvent(actor: ActorContext, eventId: string): Promise<void> {
    const event = await this.options.repository.findEvent(actor.organizationId, eventId);

    if (event === null) {
      throw eventNotFoundError();
    }

    this.assertEventManagerScope(actor, event.managerMembershipId);
  }

  private assertEventManagerScope(actor: ActorContext, managerMembershipId: string | null): void {
    if (actor.role === 'EVENT_MANAGER' && managerMembershipId !== actor.membershipId) {
      throw forbiddenError();
    }
  }

  private async audit(
    actor: ActorContext,
    metadata: RequestMetadata,
    actionType: string,
    resourceId: string,
    result: 'SUCCESS' | 'FAILURE',
    extra: Record<string, unknown>,
  ): Promise<void> {
    await recordAuditBestEffort(this.options.audit, this.options.logger, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      category: 'SENSITIVE_DATA',
      actionType,
      resourceType: 'check_in',
      resourceId,
      result,
      metadata: extra,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
    });
  }
}
