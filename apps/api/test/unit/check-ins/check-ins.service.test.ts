import type { Event, Participant, Registration } from '@prisma/client';
import pino from 'pino';
import { describe, expect, it, vi } from 'vitest';
import type {
  CheckInCreateData,
  CheckInsRepository,
} from '../../../src/modules/check-ins/check-ins.repository.js';
import { CheckInsService } from '../../../src/modules/check-ins/check-ins.service.js';
import type { CheckInRecord } from '../../../src/modules/check-ins/check-ins.types.js';
import type { AuditPort } from '../../../src/shared/ports/audit.port.js';
import type { ActorContext } from '../../../src/shared/types/actor-context.js';
import type { RequestMetadata } from '../../../src/shared/http/request-context.js';

const organizationId = '00000000-0000-4000-8000-000000000001';
const eventId = '00000000-0000-4000-8000-000000000002';
const participantId = '00000000-0000-4000-8000-000000000003';
const registrationId = '00000000-0000-4000-8000-000000000004';
const userId = '00000000-0000-4000-8000-000000000005';
const membershipId = '00000000-0000-4000-8000-000000000006';
const now = new Date('2026-01-10T11:00:00.000Z');

const actor: ActorContext = {
  userId,
  sessionId: 'session',
  organizationId,
  membershipId,
  roleHint: 'OWNER',
  tokenId: 'token',
  role: 'OWNER',
};

const metadata: RequestMetadata = { ipAddress: '127.0.0.1', userAgent: 'vitest' };

const event = {
  id: eventId,
  organizationId,
  name: 'Check-in event',
  status: 'ONGOING',
  startAt: new Date('2026-01-10T10:00:00.000Z'),
  endAt: new Date('2026-01-10T12:00:00.000Z'),
  checkInOpensOffsetMinutes: 0,
  checkInClosesOffsetMinutes: 0,
  managerMembershipId: null,
} as unknown as Event;

const participant = {
  id: participantId,
  organizationId,
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  deletedAt: null,
  erasedAt: null,
} as unknown as Participant;

const registration = {
  id: registrationId,
  organizationId,
  eventId,
  participantId,
  status: 'CONFIRMED',
  deletedAt: null,
} as unknown as Registration;

function record(data: CheckInCreateData, id: string): CheckInRecord {
  return {
    id,
    organizationId: data.organizationId,
    eventId: data.eventId,
    participantId: data.participantId,
    registrationId: data.registrationId,
    status: data.status,
    reason: data.reason,
    source: data.source,
    checkedInAt: data.checkedInAt,
    createdByUserId: data.createdByUserId,
    createdAt: now,
    event: { id: eventId, name: event.name, managerMembershipId: null },
    participant: { id: participantId, firstName: 'Ada', lastName: 'Lovelace' },
    registration: {
      id: registrationId,
      status: 'CONFIRMED',
      eventId,
      participantId,
    },
  } as unknown as CheckInRecord;
}

function buildService(
  overrides: {
    hasValidCheckIn?: boolean;
    createValidResult?: CheckInRecord | null;
    participant?: Participant | null;
    event?: Event | null;
    registration?: Registration | null;
  } = {},
) {
  const created: CheckInCreateData[] = [];
  const auditRecord = vi.fn().mockResolvedValue(undefined);
  const repository = {
    findParticipant: vi
      .fn()
      .mockResolvedValue(overrides.participant === undefined ? participant : overrides.participant),
    findEvent: vi.fn().mockResolvedValue(overrides.event === undefined ? event : overrides.event),
    findRegistration: vi
      .fn()
      .mockResolvedValue(
        overrides.registration === undefined ? registration : overrides.registration,
      ),
    hasValidCheckIn: vi.fn().mockResolvedValue(overrides.hasValidCheckIn ?? false),
    createValid: vi.fn().mockResolvedValue(
      overrides.createValidResult === undefined
        ? record(
            {
              organizationId,
              eventId,
              participantId,
              registrationId,
              status: 'VALID',
              reason: null,
              source: 'MANUAL',
              checkedInAt: now,
              createdByUserId: userId,
            },
            '00000000-0000-4000-8000-0000000000aa',
          )
        : overrides.createValidResult,
    ),
    create: vi.fn().mockImplementation(async (data: CheckInCreateData) => {
      created.push(data);
      return record(
        data,
        `00000000-0000-4000-8000-0000000000${(created.length + 16).toString(16)}`,
      );
    }),
  } as unknown as CheckInsRepository;

  const service = new CheckInsService({
    repository,
    audit: { record: auditRecord } as unknown as AuditPort,
    clock: { now: () => now },
    logger: pino({ level: 'silent' }),
  });

  return { service, repository, created, auditRecord };
}

const body = {
  eventId,
  participantId,
  registrationId,
  source: 'MANUAL' as const,
  checkedInAt: now,
};

describe('CheckInsService duplicate handling', () => {
  it('creates a VALID check-in on the first scan', async () => {
    const { service, repository, created, auditRecord } = buildService();

    const result = await service.create(actor, body, metadata);

    expect(result.status).toBe('VALID');
    expect(result.reason).toBeNull();
    expect(repository.create).not.toHaveBeenCalled();
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: 'CHECK_IN_RECORDED', result: 'SUCCESS' }),
    );
    expect(created).toHaveLength(0);
  });

  it('persists an INVALID/DUPLICATE row when a VALID check-in already exists', async () => {
    const { service, repository, created } = buildService({ hasValidCheckIn: true });

    const result = await service.create(actor, body, metadata);

    expect(result).toMatchObject({ status: 'INVALID', reason: 'DUPLICATE' });
    expect(repository.createValid).not.toHaveBeenCalled();
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      status: 'INVALID',
      reason: 'DUPLICATE',
      eventId,
      participantId,
      registrationId,
      source: 'MANUAL',
    });
  });

  it('records every additional attempt as a separate INVALID/DUPLICATE row', async () => {
    const { service, created } = buildService({ hasValidCheckIn: true });

    await service.create(actor, body, metadata);
    await service.create(actor, body, metadata);
    await service.create(actor, body, metadata);

    expect(created).toHaveLength(3);
    expect(created.every((row) => row.status === 'INVALID' && row.reason === 'DUPLICATE')).toBe(
      true,
    );
  });

  it('records INVALID/DUPLICATE when a concurrent scan wins the partial unique index', async () => {
    const { service, created } = buildService({ hasValidCheckIn: false, createValidResult: null });

    const result = await service.create(actor, body, metadata);

    expect(result).toMatchObject({ status: 'INVALID', reason: 'DUPLICATE' });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ status: 'INVALID', reason: 'DUPLICATE' });
  });

  it('keeps recording other invalidity reasons unchanged', async () => {
    const { service, created } = buildService({ participant: null });

    const result = await service.create(actor, body, metadata);

    expect(result).toMatchObject({ status: 'INVALID', reason: 'PARTICIPANT_NOT_FOUND' });
    expect(created[0]).toMatchObject({
      status: 'INVALID',
      reason: 'PARTICIPANT_NOT_FOUND',
      participantId: null,
    });
  });

  it('never creates a VALID row when eligibility fails', async () => {
    const { service, repository } = buildService({
      event: { ...event, status: 'CANCELLED' } as unknown as Event,
      hasValidCheckIn: true,
    });

    const result = await service.create(actor, body, metadata);

    expect(result).toMatchObject({ status: 'INVALID', reason: 'EVENT_CANCELLED' });
    expect(repository.createValid).not.toHaveBeenCalled();
  });
});
