import type { DuplicateStrategy, Event, Participant, TransactionStatus } from '@prisma/client';
import type { DatabaseClient } from '../../shared/database/database-client.js';
import { normalizeMoney } from '../../shared/finance/money.js';
import { evaluateCheckInEligibility } from '../check-ins/check-in-policy.js';
import type { CheckInsRepository } from '../check-ins/check-ins.repository.js';
import type { ParticipantsRepository } from '../participants/participants.repository.js';
import { canTransitionRegistrationStatus } from '../registrations/registration-status.js';
import type { RegistrationsRepository } from '../registrations/registrations.repository.js';
import type { TransactionsRepository } from '../transactions/transactions.repository.js';
import type { ImportFieldError } from './import-schema.js';
import {
  isUuid,
  type ParsedCheckIn,
  type ParsedParticipant,
  type ParsedPayment,
  type ParsedRegistration,
} from './import-schema.js';
import type { ImportsRepository } from './imports.repository.js';

export type ImportRowOutcome = 'CREATED' | 'UPDATED' | 'SKIPPED' | 'INVALID_RECORDED';

export interface ImportRowFailure {
  ok: false;
  errors: ImportFieldError[];
}

export type ImportRowWriteResult = { ok: true; outcome: ImportRowOutcome } | ImportRowFailure;

export interface ImportWriterContext {
  organizationId: string;
  event: Event | null;
  userId: string;
  strategy: DuplicateStrategy;
  now: Date;
}

export interface ImportWriterDependencies {
  imports: ImportsRepository;
  participants: ParticipantsRepository;
  registrations: RegistrationsRepository;
  transactions: TransactionsRepository;
  checkIns: CheckInsRepository;
}

type ParticipantResolution =
  { kind: 'FOUND'; participant: Participant } | { kind: 'MISSING' } | { kind: 'AMBIGUOUS' };

const MAX_ROW_ERRORS = 10;

function rowError(column: string, code: string, message: string): ImportRowFailure {
  return { ok: false, errors: [{ column, code, message }].slice(0, MAX_ROW_ERRORS) };
}

function participantEmailKey(organizationId: string, email: string): string {
  return `import:participant:${organizationId}:${email.toLowerCase()}`;
}

export class ImportWriter {
  constructor(private readonly deps: ImportWriterDependencies) {}

  private resolveParticipant(
    tx: DatabaseClient,
    organizationId: string,
    email: string,
  ): Promise<ParticipantResolution> {
    return this.deps.imports
      .findParticipantsByEmails(organizationId, [email], tx)
      .then(async (candidates) => {
        const active = candidates.filter((candidate) => candidate.mergedIntoParticipantId === null);

        if (active.length > 1) {
          return { kind: 'AMBIGUOUS' } as ParticipantResolution;
        }

        if (active.length === 1) {
          return { kind: 'FOUND', participant: active[0] as Participant } as ParticipantResolution;
        }

        const merged = await this.deps.imports.findMergedParticipantsByEmail(
          organizationId,
          email,
          tx,
        );
        const targets = new Map<string, Participant>();

        for (const candidate of merged) {
          if (candidate.mergedIntoParticipantId === null) {
            continue;
          }

          const target = await this.deps.imports.findParticipantById(
            organizationId,
            candidate.mergedIntoParticipantId,
            tx,
          );

          if (target !== null) {
            targets.set(target.id, target);
          }
        }

        if (targets.size > 1) {
          return { kind: 'AMBIGUOUS' } as ParticipantResolution;
        }

        const survivor = [...targets.values()][0];

        return survivor === undefined
          ? ({ kind: 'MISSING' } as ParticipantResolution)
          : ({ kind: 'FOUND', participant: survivor } as ParticipantResolution);
      });
  }

  private async createParticipant(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    email: string,
    firstName: string,
    lastName: string,
  ): Promise<Participant> {
    return this.deps.participants.create(
      {
        organizationId: ctx.organizationId,
        firstName,
        lastName,
        email,
        phone: null,
        country: null,
        region: null,
        city: null,
        birthYear: null,
        gender: null,
      },
      tx,
    );
  }

  private async resolveOrCreateParticipant(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    email: string,
    firstName: string | undefined,
    lastName: string | undefined,
  ): Promise<
    { kind: 'FOUND'; participant: Participant } | { kind: 'MISSING' } | { kind: 'AMBIGUOUS' }
  > {
    await this.deps.imports.lock(tx, participantEmailKey(ctx.organizationId, email));
    const resolved = await this.resolveParticipant(tx, ctx.organizationId, email);

    if (resolved.kind !== 'MISSING') {
      return resolved;
    }

    if (firstName === undefined || lastName === undefined) {
      return { kind: 'MISSING' };
    }

    const participant = await this.createParticipant(tx, ctx, email, firstName, lastName);
    return { kind: 'FOUND', participant };
  }

  async writeParticipant(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    value: ParsedParticipant,
  ): Promise<ImportRowWriteResult> {
    await this.deps.imports.lock(tx, participantEmailKey(ctx.organizationId, value.email));
    const resolved = await this.resolveParticipant(tx, ctx.organizationId, value.email);

    if (resolved.kind === 'AMBIGUOUS') {
      return rowError('email', 'AMBIGUOUS_PARTICIPANT', 'Multiple participants share this email.');
    }

    if (resolved.kind === 'FOUND') {
      if (ctx.strategy === 'SKIP') {
        return { ok: true, outcome: 'SKIPPED' };
      }

      if (ctx.strategy === 'ERROR') {
        return rowError('email', 'DUPLICATE_PARTICIPANT', 'A participant already uses this email.');
      }

      await this.deps.participants.update(
        ctx.organizationId,
        resolved.participant.id,
        {
          firstName: value.firstName,
          lastName: value.lastName,
          ...(value.phone === undefined ? {} : { phone: value.phone }),
          ...(value.country === undefined ? {} : { country: value.country }),
          ...(value.region === undefined ? {} : { region: value.region }),
          ...(value.city === undefined ? {} : { city: value.city }),
          ...(value.birthYear === undefined ? {} : { birthYear: value.birthYear }),
          ...(value.gender === undefined ? {} : { gender: value.gender }),
        },
        tx,
      );

      return { ok: true, outcome: 'UPDATED' };
    }

    await this.createParticipant(tx, ctx, value.email, value.firstName, value.lastName);
    return { ok: true, outcome: 'CREATED' };
  }

  async writeRegistration(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    value: ParsedRegistration,
  ): Promise<ImportRowWriteResult> {
    if (ctx.event === null) {
      return rowError('eventId', 'EVENT_REQUIRED', 'An event is required.');
    }

    const resolved = await this.resolveOrCreateParticipant(
      tx,
      ctx,
      value.email,
      value.firstName,
      value.lastName,
    );

    if (resolved.kind === 'AMBIGUOUS') {
      return rowError('email', 'AMBIGUOUS_PARTICIPANT', 'Multiple participants share this email.');
    }

    if (resolved.kind === 'MISSING') {
      return rowError(
        'email',
        'PARTICIPANT_NOT_FOUND',
        'No participant matches this email and first_name/last_name are missing.',
      );
    }

    const ticket = isUuid(value.ticket)
      ? await this.deps.registrations.findTicket(ctx.organizationId, value.ticket, tx)
      : null;
    const tickets =
      ticket === null
        ? await this.deps.imports.findTicketsByName(
            ctx.organizationId,
            ctx.event.id,
            value.ticket,
            tx,
          )
        : [ticket];

    if (tickets.length === 0) {
      return rowError('ticket', 'TICKET_NOT_FOUND', 'No ticket matches this name or identifier.');
    }

    if (tickets.length > 1) {
      return rowError('ticket', 'AMBIGUOUS_TICKET', 'Multiple tickets share this name.');
    }

    const selectedTicket = tickets[0] as (typeof tickets)[number];

    if (selectedTicket.eventId !== ctx.event.id) {
      return rowError('ticket', 'TICKET_EVENT_MISMATCH', 'The ticket belongs to another event.');
    }

    await this.deps.imports.lock(
      tx,
      `import:registration:${ctx.organizationId}:${ctx.event.id}:${resolved.participant.id}`,
    );
    const existing = await this.deps.imports.findRegistrationsForParticipant(
      ctx.organizationId,
      ctx.event.id,
      resolved.participant.id,
      tx,
    );

    if (existing.length > 1) {
      return rowError(
        'email',
        'AMBIGUOUS_REGISTRATION',
        'Multiple registrations exist for this participant and event.',
      );
    }

    const registration = existing[0];

    if (registration !== undefined) {
      if (ctx.strategy === 'SKIP') {
        return { ok: true, outcome: 'SKIPPED' };
      }

      if (ctx.strategy === 'ERROR') {
        return rowError(
          'email',
          'DUPLICATE_REGISTRATION',
          'A registration already exists for this participant and event.',
        );
      }

      if (
        value.status !== registration.status &&
        !canTransitionRegistrationStatus(registration.status, value.status)
      ) {
        return rowError(
          'status',
          'INVALID_TRANSITION',
          `The status cannot change from ${registration.status} to ${value.status}.`,
        );
      }

      await this.deps.registrations.update(
        ctx.organizationId,
        registration.id,
        {
          status: value.status,
          ticketId: selectedTicket.id,
          ...(value.registeredAt === undefined ? {} : { registeredAt: value.registeredAt }),
          ...(value.status === 'CANCELLED' && registration.status !== 'CANCELLED'
            ? { cancelledAt: ctx.now }
            : {}),
          ...(value.sourceDetail === undefined ? {} : { sourceDetail: value.sourceDetail }),
        },
        tx,
      );

      return { ok: true, outcome: 'UPDATED' };
    }

    await this.deps.registrations.create(
      {
        organizationId: ctx.organizationId,
        eventId: ctx.event.id,
        participantId: resolved.participant.id,
        ticketId: selectedTicket.id,
        status: value.status,
        source: value.source,
        sourceDetail: value.sourceDetail ?? null,
        registeredAt: value.registeredAt ?? ctx.now,
        cancelledAt: value.status === 'CANCELLED' ? ctx.now : null,
      },
      tx,
    );

    return { ok: true, outcome: 'CREATED' };
  }

  async writeCheckIn(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    value: ParsedCheckIn,
  ): Promise<ImportRowWriteResult> {
    if (ctx.event === null) {
      return rowError('eventId', 'EVENT_REQUIRED', 'An event is required.');
    }

    const resolved = await this.resolveParticipant(tx, ctx.organizationId, value.email);

    if (resolved.kind === 'AMBIGUOUS') {
      return rowError('email', 'AMBIGUOUS_PARTICIPANT', 'Multiple participants share this email.');
    }

    if (resolved.kind === 'MISSING') {
      await this.deps.checkIns.create(
        {
          organizationId: ctx.organizationId,
          eventId: ctx.event.id,
          participantId: null,
          registrationId: null,
          status: 'INVALID',
          reason: 'PARTICIPANT_NOT_FOUND',
          source: 'CSV',
          checkedInAt: value.checkedInAt,
          createdByUserId: ctx.userId,
        },
        tx,
      );

      return { ok: true, outcome: 'INVALID_RECORDED' };
    }

    const registrations = await this.deps.imports.findRegistrationsForParticipant(
      ctx.organizationId,
      ctx.event.id,
      resolved.participant.id,
      tx,
    );

    if (registrations.length > 1) {
      return rowError(
        'email',
        'AMBIGUOUS_REGISTRATION',
        'Multiple registrations exist for this participant and event.',
      );
    }

    const registration = registrations[0];

    if (registration === undefined) {
      await this.deps.checkIns.create(
        {
          organizationId: ctx.organizationId,
          eventId: ctx.event.id,
          participantId: resolved.participant.id,
          registrationId: null,
          status: 'INVALID',
          reason: 'REGISTRATION_NOT_FOUND',
          source: 'CSV',
          checkedInAt: value.checkedInAt,
          createdByUserId: ctx.userId,
        },
        tx,
      );

      return { ok: true, outcome: 'INVALID_RECORDED' };
    }

    const hasValid = await this.deps.checkIns.hasValidCheckIn(
      ctx.organizationId,
      ctx.event.id,
      resolved.participant.id,
      tx,
    );
    const eligibility = evaluateCheckInEligibility({
      event: ctx.event,
      registrationStatus: registration.status,
      hasValidCheckIn: hasValid,
      checkedInAt: value.checkedInAt,
    });

    if (eligibility.status === 'INVALID') {
      await this.deps.checkIns.create(
        {
          organizationId: ctx.organizationId,
          eventId: ctx.event.id,
          participantId: resolved.participant.id,
          registrationId: registration.id,
          status: 'INVALID',
          reason: eligibility.reason,
          source: 'CSV',
          checkedInAt: value.checkedInAt,
          createdByUserId: ctx.userId,
        },
        tx,
      );

      return { ok: true, outcome: 'INVALID_RECORDED' };
    }

    const created = await this.deps.checkIns.createValid(
      {
        organizationId: ctx.organizationId,
        eventId: ctx.event.id,
        participantId: resolved.participant.id,
        registrationId: registration.id,
        source: 'CSV',
        checkedInAt: value.checkedInAt,
        createdByUserId: ctx.userId,
      },
      tx,
    );

    if (created === null) {
      await this.deps.checkIns.create(
        {
          organizationId: ctx.organizationId,
          eventId: ctx.event.id,
          participantId: resolved.participant.id,
          registrationId: registration.id,
          status: 'INVALID',
          reason: 'DUPLICATE',
          source: 'CSV',
          checkedInAt: value.checkedInAt,
          createdByUserId: ctx.userId,
        },
        tx,
      );

      return { ok: true, outcome: 'INVALID_RECORDED' };
    }

    return { ok: true, outcome: 'CREATED' };
  }

  async writePayment(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    value: ParsedPayment,
  ): Promise<ImportRowWriteResult> {
    if (ctx.event === null) {
      return rowError('eventId', 'EVENT_REQUIRED', 'An event is required.');
    }

    if (value.status !== 'PAID' && value.paidAt !== undefined) {
      return rowError(
        'paid_at',
        'PAID_AT_UNEXPECTED',
        'paid_at is only allowed for PAID payments.',
      );
    }

    if (value.type === 'TICKET') {
      const registration = await this.resolveTicketRegistration(tx, ctx, value);

      if ('errors' in registration) {
        return registration;
      }

      await this.deps.imports.lock(
        tx,
        `import:transaction:ticket:${ctx.organizationId}:${registration.id}`,
      );
      const existing = await this.deps.imports.findTicketTransactionsForRegistrations(
        ctx.organizationId,
        [registration.id],
        tx,
      );

      return this.applyPayment(
        tx,
        ctx,
        existing[0],
        {
          organizationId: ctx.organizationId,
          eventId: ctx.event.id,
          type: 'TICKET',
          amount: normalizeMoney(value.amount),
          registrationId: registration.id,
        },
        value,
      );
    }

    if (value.boothReservationId === undefined) {
      return rowError(
        'booth_reservation_id',
        'REQUIRED',
        'A BOOTH payment requires booth_reservation_id.',
      );
    }

    const reservation = await this.deps.transactions.findBoothReservation(
      ctx.organizationId,
      value.boothReservationId,
      tx,
    );

    if (reservation === null || reservation.eventId !== ctx.event.id) {
      return rowError(
        'booth_reservation_id',
        'RESERVATION_NOT_FOUND',
        'No reservation matches this identifier for the event.',
      );
    }

    await this.deps.imports.lock(
      tx,
      `import:transaction:booth:${ctx.organizationId}:${reservation.id}`,
    );
    const existing = await this.deps.imports.findBoothTransactionsForReservations(
      ctx.organizationId,
      [reservation.id],
      tx,
    );

    return this.applyPayment(
      tx,
      ctx,
      existing[0],
      {
        organizationId: ctx.organizationId,
        eventId: ctx.event.id,
        type: 'BOOTH',
        amount: normalizeMoney(value.amount),
        boothReservationId: reservation.id,
      },
      value,
    );
  }

  private async resolveTicketRegistration(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    value: ParsedPayment,
  ): Promise<{ id: string } | { ok: false; errors: ImportFieldError[] }> {
    if (ctx.event === null) {
      return rowError('eventId', 'EVENT_REQUIRED', 'An event is required.');
    }

    if (value.registrationId !== undefined) {
      const registration = await this.deps.transactions.findRegistration(
        ctx.organizationId,
        value.registrationId,
        tx,
      );

      if (registration === null || registration.eventId !== ctx.event.id) {
        return rowError(
          'registration_id',
          'REGISTRATION_NOT_FOUND',
          'No registration matches this identifier for the event.',
        );
      }

      return { id: registration.id };
    }

    if (value.email === undefined) {
      return rowError('email', 'REQUIRED', 'A TICKET payment requires email or registration_id.');
    }

    const resolved = await this.resolveParticipant(tx, ctx.organizationId, value.email);

    if (resolved.kind === 'AMBIGUOUS') {
      return rowError('email', 'AMBIGUOUS_PARTICIPANT', 'Multiple participants share this email.');
    }

    if (resolved.kind === 'MISSING') {
      return rowError('email', 'PARTICIPANT_NOT_FOUND', 'No participant matches this email.');
    }

    const registrations = await this.deps.imports.findRegistrationsForParticipant(
      ctx.organizationId,
      ctx.event.id,
      resolved.participant.id,
      tx,
    );

    if (registrations.length === 0) {
      return rowError(
        'email',
        'REGISTRATION_NOT_FOUND',
        'No registration exists for this participant and event.',
      );
    }

    if (registrations.length > 1) {
      return rowError(
        'email',
        'AMBIGUOUS_REGISTRATION',
        'Multiple registrations exist for this participant and event.',
      );
    }

    return { id: (registrations[0] as { id: string }).id };
  }

  private async applyPayment(
    tx: DatabaseClient,
    ctx: ImportWriterContext,
    existing: { id: string; status: TransactionStatus } | undefined,
    data: {
      organizationId: string;
      eventId: string;
      type: 'TICKET' | 'BOOTH';
      amount: string;
      registrationId?: string;
      boothReservationId?: string;
    },
    value: ParsedPayment,
  ): Promise<ImportRowWriteResult> {
    const paidAt = value.status === 'PAID' ? (value.paidAt ?? null) : null;

    if (existing === undefined) {
      await this.deps.transactions.create({ ...data, status: value.status, paidAt }, tx);

      return { ok: true, outcome: 'CREATED' };
    }

    if (ctx.strategy === 'SKIP') {
      return { ok: true, outcome: 'SKIPPED' };
    }

    if (ctx.strategy === 'ERROR') {
      return rowError(
        'type',
        'DUPLICATE_TRANSACTION',
        'A transaction already exists for this reference.',
      );
    }

    if (existing.status !== 'PENDING') {
      return rowError(
        'status',
        'IMMUTABLE_TRANSACTION',
        'Only PENDING transactions can be updated by an import.',
      );
    }

    await this.deps.transactions.updatePayment(
      ctx.organizationId,
      existing.id,
      { status: value.status, amount: data.amount, paidAt },
      tx,
    );

    return { ok: true, outcome: 'UPDATED' };
  }
}
