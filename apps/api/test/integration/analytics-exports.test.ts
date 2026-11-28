import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pino from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Membership, Role } from '@prisma/client';
import { AnalyticsFacade, ALL_KPIS } from '../../src/modules/analytics/analytics.facade.js';
import type {
  AnalyticsPrincipal,
  AnalyticsResponse,
} from '../../src/modules/analytics/analytics.types.js';
import { PrismaAuditWriter } from '../../src/modules/audit/audit.writer.js';
import { createExportProcessor } from '../../src/modules/exports/exports.processor.js';
import { ExportsRepository } from '../../src/modules/exports/exports.repository.js';
import { ExportsService } from '../../src/modules/exports/exports.service.js';
import type { CreateExportBody } from '../../src/modules/exports/exports.schemas.js';
import { LocalPrivateStorage } from '../../src/shared/storage/private-storage.js';
import { systemClock } from '../../src/shared/ports/clock.port.js';
import type { ActorContext } from '../../src/shared/types/actor-context.js';
import { createTestClient } from './helpers/database.js';
import {
  createBooth,
  createBoothReservation,
  createCheckIn,
  createEvent,
  createExhibitor,
  createMembership,
  createOrganization,
  createParticipant,
  createRegistration,
  createTicket,
  createTransaction,
  createUser,
  unique,
  uniqueEmail,
} from './helpers/factories.js';

const client = createTestClient();
const logger = pino({ level: 'silent' });
const facade = new AnalyticsFacade({ client, clock: systemClock, maxCompareEvents: 10 });

let organizationId: string;
let ownerMembershipId: string;
let managerMembershipId: string;
let analystMembershipId: string;
let viewerMembershipId: string;
let ownerUserId: string;
let analystUserId: string;

let owner: AnalyticsPrincipal;
let analyst: AnalyticsPrincipal;
let viewer: AnalyticsPrincipal;
let manager: AnalyticsPrincipal;

let eventAId: string;
let eventBId: string;
let eventEmptyId: string;
let eventDraftId: string;
let historicalEventId: string;
let foreignEventId: string;

const ANALYTICS_START = new Date('2026-01-10T10:00:00.000Z');

function kpis(response: AnalyticsResponse): Map<string, (typeof response.kpis)[number]> {
  return new Map(response.kpis.map((kpi) => [kpi.code, kpi]));
}

function actorFor(role: Role, membershipId: string, userId: string): ActorContext {
  return {
    userId,
    sessionId: 'session',
    organizationId,
    membershipId,
    roleHint: role,
    tokenId: 'token',
    role,
  };
}

beforeAll(async () => {
  const organization = await createOrganization(client);
  organizationId = organization.id;

  const ownerUser = await createUser(client);
  const managerUser = await createUser(client);
  const analystUser = await createUser(client);
  const viewerUser = await createUser(client);
  ownerUserId = ownerUser.id;
  analystUserId = analystUser.id;

  const memberships: Membership[] = await Promise.all([
    createMembership(client, organization.id, ownerUser.id, 'OWNER'),
    createMembership(client, organization.id, managerUser.id, 'EVENT_MANAGER'),
    createMembership(client, organization.id, analystUser.id, 'ANALYST'),
    createMembership(client, organization.id, viewerUser.id, 'VIEWER'),
  ]);
  ownerMembershipId = memberships[0]!.id;
  managerMembershipId = memberships[1]!.id;
  analystMembershipId = memberships[2]!.id;
  viewerMembershipId = memberships[3]!.id;

  owner = { organizationId, membershipId: ownerMembershipId, role: 'OWNER' };
  manager = { organizationId, membershipId: managerMembershipId, role: 'EVENT_MANAGER' };
  analyst = { organizationId, membershipId: analystMembershipId, role: 'ANALYST' };
  viewer = { organizationId, membershipId: viewerMembershipId, role: 'VIEWER' };

  const eventA = await createEvent(client, organization.id, {
    managerMembershipId,
  });
  await client.event.update({
    where: { id: eventA.id },
    data: {
      name: 'Analytics Conference',
      startAt: ANALYTICS_START,
      endAt: new Date(ANALYTICS_START.getTime() + 8 * 60 * 60 * 1000),
    },
  });
  eventAId = eventA.id;

  const eventB = await createEvent(client, organization.id, { name: 'Second Conference' });
  eventBId = eventB.id;
  eventEmptyId = (await createEvent(client, organization.id, { name: 'Empty Conference' })).id;
  eventDraftId = (
    await client.event.create({
      data: {
        organizationId: organization.id,
        name: unique('Draft'),
        type: 'WORKSHOP',
        status: 'DRAFT',
        startAt: ANALYTICS_START,
        endAt: new Date(ANALYTICS_START.getTime() + 3_600_000),
        timezone: 'Europe/Paris',
      },
    })
  ).id;

  const historical = await client.event.create({
    data: {
      organizationId: organization.id,
      name: 'Historical Event',
      type: 'CONFERENCE',
      status: 'ARCHIVED',
      startAt: new Date('2025-11-01T10:00:00.000Z'),
      endAt: new Date('2025-11-01T18:00:00.000Z'),
      timezone: 'Europe/Paris',
    },
  });
  historicalEventId = historical.id;

  const foreignOrganization = await createOrganization(client);
  foreignEventId = (await createEvent(client, foreignOrganization.id)).id;

  const ticketA = await createTicket(client, organization.id, eventAId);
  const ticketB = await createTicket(client, organization.id, eventBId);

  const p1 = await createParticipant(client, organization.id, {
    firstName: 'Alice',
    lastName: 'Martin',
    email: uniqueEmail('alice'),
  });
  const p2 = await createParticipant(client, organization.id, {
    firstName: 'Bob',
    lastName: 'Durand',
    email: uniqueEmail('bob'),
  });
  const p3 = await createParticipant(client, organization.id, {
    firstName: 'Chloe',
    lastName: 'Petit',
    email: uniqueEmail('chloe'),
  });
  const p4 = await createParticipant(client, organization.id, {
    firstName: 'David',
    lastName: 'Moreau',
    email: uniqueEmail('david'),
  });
  const p5 = await createParticipant(client, organization.id, {
    firstName: 'Emma',
    lastName: 'Simon',
    email: uniqueEmail('emma'),
  });

  await client.participant.update({
    where: { id: p1.id },
    data: { birthYear: 1996, gender: 'FEMALE', country: 'FR' },
  });
  await client.participant.update({
    where: { id: p2.id },
    data: { birthYear: 1981, gender: 'MALE', country: 'MA' },
  });
  await client.participant.update({
    where: { id: p3.id },
    data: { birthYear: 2000, gender: 'NON_BINARY', country: 'FR' },
  });
  await client.participant.update({
    where: { id: p4.id },
    data: { birthYear: 1950, gender: null, country: null },
  });

  const reg1 = await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p1.id,
    ticketId: ticketA.id,
    status: 'CONFIRMED',
  });
  await client.registration.update({ where: { id: reg1.id }, data: { source: 'MANUAL' } });
  const reg2 = await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p2.id,
    ticketId: ticketA.id,
    status: 'CONFIRMED',
  });
  await client.registration.update({ where: { id: reg2.id }, data: { source: 'IMPORT' } });
  const reg3 = await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p3.id,
    ticketId: ticketA.id,
    status: 'PENDING',
  });
  await client.registration.update({ where: { id: reg3.id }, data: { source: 'PARTNER' } });
  const reg4 = await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p4.id,
    ticketId: ticketA.id,
    status: 'CONFIRMED',
  });
  await client.registration.update({
    where: { id: reg4.id },
    data: { source: 'INGESTION_API' },
  });
  await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p5.id,
    ticketId: ticketA.id,
    status: 'CANCELLED',
  });
  const regB = await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventBId,
    participantId: p5.id,
    ticketId: ticketB.id,
    status: 'CONFIRMED',
  });

  await client.registration.updateMany({
    where: { organizationId: organization.id, eventId: { in: [eventAId, eventBId] } },
    data: { registeredAt: new Date('2026-01-15T10:00:00.000Z') },
  });

  await createCheckIn(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p1.id,
    registrationId: reg1.id,
    status: 'VALID',
  });
  await createCheckIn(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p3.id,
    registrationId: reg3.id,
    status: 'INVALID',
    reason: 'REGISTRATION_NOT_CONFIRMED',
  });
  await createCheckIn(client, {
    organizationId: organization.id,
    eventId: eventAId,
    participantId: p4.id,
    registrationId: reg4.id,
    status: 'INVALID',
    reason: 'OUTSIDE_WINDOW',
  });
  const historicalTicket = await createTicket(client, organization.id, historicalEventId);
  const historicalRegistration = await createRegistration(client, {
    organizationId: organization.id,
    eventId: historicalEventId,
    participantId: p1.id,
    ticketId: historicalTicket.id,
    status: 'CONFIRMED',
  });
  await client.checkIn.create({
    data: {
      organizationId: organization.id,
      eventId: historicalEventId,
      participantId: p1.id,
      registrationId: historicalRegistration.id,
      status: 'VALID',
      source: 'MANUAL',
      checkedInAt: new Date('2025-11-01T11:00:00.000Z'),
    },
  });
  await createCheckIn(client, {
    organizationId: organization.id,
    eventId: eventBId,
    participantId: p5.id,
    registrationId: regB.id,
    status: 'VALID',
  });

  const ticketPaid = await createTransaction(client, {
    organizationId: organization.id,
    eventId: eventAId,
    type: 'TICKET',
    registrationId: reg1.id,
    status: 'PAID',
    amount: '120.00',
  });
  await createTransaction(client, {
    organizationId: organization.id,
    eventId: eventAId,
    type: 'TICKET',
    registrationId: reg2.id,
    status: 'PENDING',
    amount: '50.00',
  });
  await createTransaction(client, {
    organizationId: organization.id,
    eventId: eventAId,
    type: 'TICKET',
    registrationId: reg3.id,
    status: 'PAID',
    amount: '80.00',
  });
  await client.refund.create({
    data: {
      organizationId: organization.id,
      transactionId: ticketPaid.id,
      amount: '20.00',
      reason: 'partial',
    },
  });
  await createTransaction(client, {
    organizationId: organization.id,
    eventId: eventBId,
    type: 'TICKET',
    registrationId: regB.id,
    status: 'PAID',
    amount: '40.00',
  });

  const exhibitor1 = await createExhibitor(client, organization.id);
  const exhibitor2 = await createExhibitor(client, organization.id);
  const booth1 = await createBooth(client, organization.id, eventAId);
  const booth2 = await createBooth(client, organization.id, eventAId);
  const booth3 = await createBooth(client, organization.id, eventAId);
  await client.booth.update({ where: { id: booth3.id }, data: { status: 'UNAVAILABLE' } });

  const reservation1 = await createBoothReservation(client, {
    organizationId: organization.id,
    eventId: eventAId,
    boothId: booth1.id,
    exhibitorId: exhibitor1.id,
  });
  await client.boothReservation.update({
    where: { id: reservation1.id },
    data: { priceAmount: '500.00' },
  });
  await createBoothReservation(client, {
    organizationId: organization.id,
    eventId: eventAId,
    boothId: booth2.id,
    exhibitorId: exhibitor2.id,
  });
  await createTransaction(client, {
    organizationId: organization.id,
    eventId: eventAId,
    type: 'BOOTH',
    boothReservationId: reservation1.id,
    status: 'PAID',
    amount: '300.00',
  });
});

afterAll(async () => {
  await client.$disconnect();
});

describe('analytics integration', () => {
  it('computes exactly the 24 documented KPIs with real data', async () => {
    const response = await facade.advanced(owner, { eventIds: [eventAId] }, ALL_KPIS);
    const byCode = kpis(response);

    expect(response.kpis).toHaveLength(24);
    expect(byCode.get('REG-001')).toMatchObject({ status: 'OK', value: 3, unit: 'count' });
    expect(byCode.get('REG-002')).toMatchObject({ status: 'OK', value: 75 });
    expect(byCode.get('PAR-001')).toMatchObject({ status: 'OK', value: 4 });
    expect(byCode.get('PAR-002')).toMatchObject({ status: 'OK', value: 100 });
    expect(byCode.get('CHK-001')).toMatchObject({ status: 'OK', value: 1 });
    expect(byCode.get('CHK-002')).toMatchObject({ status: 'OK', value: 33.33 });
    expect(byCode.get('CHK-003')).toMatchObject({ status: 'OK', value: 66.67 });
    expect(byCode.get('CHK-004')).toMatchObject({ status: 'OK', value: 2 });
    expect(byCode.get('CHK-005')).toMatchObject({ status: 'OK', value: 1 });
    expect(byCode.get('REV-001')).toMatchObject({ status: 'OK', value: 200 });
    expect(byCode.get('REV-002')).toMatchObject({ status: 'OK', value: 300 });
    expect(byCode.get('REV-003')).toMatchObject({ status: 'OK', value: 500 });
    expect(byCode.get('REV-004')).toMatchObject({ status: 'OK', value: 20 });
    expect(byCode.get('REV-005')).toMatchObject({ status: 'OK', value: 480 });
    expect(byCode.get('REV-006')).toMatchObject({ status: 'OK', value: 2 });
    expect(byCode.get('REV-007')).toMatchObject({ status: 'OK', value: 100 });
    expect(byCode.get('REV-008')).toMatchObject({ status: 'OK', value: 4 });
    expect(byCode.get('EXH-001')).toMatchObject({ status: 'OK', value: 2 });
    expect(byCode.get('EXH-002')).toMatchObject({ status: 'OK', value: 2 });
    expect(byCode.get('EXH-003')).toMatchObject({
      status: 'OK',
      value: 500,
      coverage: { valued: 1, total: 2 },
    });
    expect(byCode.get('EXH-004')).toMatchObject({ status: 'OK', value: 100 });
    expect(byCode.get('AUD-001')).toMatchObject({ status: 'OK', value: null });
    expect(byCode.get('AUD-002')).toMatchObject({ status: 'OK', value: null });
    expect(byCode.get('AUD-003')).toMatchObject({ status: 'OK', value: null });

    const demographics = byCode.get('AUD-001')?.breakdown ?? [];
    expect(demographics.find((item) => item.key === 'age:25-34')?.count).toBe(2);
    expect(demographics.find((item) => item.key === 'age:45-54')?.count).toBe(1);
    expect(demographics.find((item) => item.key === 'age:65+')?.count).toBe(1);
    expect(demographics.find((item) => item.key === 'age:UNKNOWN')?.count).toBe(0);
    expect(demographics.find((item) => item.key === 'gender:UNKNOWN')?.count).toBe(1);

    const geography = byCode.get('AUD-002')?.breakdown ?? [];
    expect(geography.find((item) => item.key === 'geo:FR')?.count).toBe(2);
    expect(geography.find((item) => item.key === 'geo:MA')?.count).toBe(1);
    expect(geography.find((item) => item.key === 'geo:UNKNOWN')?.count).toBe(1);

    const sources = byCode.get('AUD-003')?.breakdown ?? [];
    expect(sources.find((item) => item.key === 'source:MANUAL')?.count).toBe(1);
    expect(sources.find((item) => item.key === 'source:IMPORT')?.count).toBe(1);
    expect(sources.find((item) => item.key === 'source:PARTNER')?.count).toBe(1);
    expect(sources.find((item) => item.key === 'source:INGESTION_API')?.count).toBe(1);
  });

  it('distinguishes N/A from a genuine zero', async () => {
    const empty = kpis(
      await facade.advanced(owner, { eventIds: [eventEmptyId] }, [
        'REG-001',
        'CHK-001',
        'REV-001',
        'AUD-001',
      ]),
    );
    expect(empty.get('REG-001')).toMatchObject({ status: 'N_A', value: null, reason: 'NO_DATA' });
    expect(empty.get('CHK-001')).toMatchObject({
      status: 'N_A',
      value: null,
      reason: 'NO_CHECKINS',
    });
    expect(empty.get('REV-001')).toMatchObject({
      status: 'N_A',
      value: null,
      reason: 'NO_TRANSACTIONS',
    });
    expect(empty.get('AUD-001')).toMatchObject({
      status: 'N_A',
      value: null,
      reason: 'NO_KNOWN_VALUES',
    });

    const emptySources = kpis(
      await facade.advanced(owner, { eventIds: [eventEmptyId] }, ['AUD-003']),
    );
    expect(emptySources.get('AUD-003')).toMatchObject({
      status: 'N_A',
      value: null,
      reason: 'NO_KNOWN_VALUES',
    });

    const second = kpis(await facade.advanced(owner, { eventIds: [eventBId] }, ['REV-004']));
    expect(second.get('REV-004')).toMatchObject({ status: 'OK', value: 0 });
  });

  it('excludes cancelled and out-of-period registrations from AUD-003', async () => {
    const sourceOrganization = await createOrganization(client, { name: unique('Source Org') });
    const sourceUser = await createUser(client);
    const sourceMembership = await createMembership(
      client,
      sourceOrganization.id,
      sourceUser.id,
      'OWNER',
    );
    const sourceEvent = await client.event.create({
      data: {
        organizationId: sourceOrganization.id,
        name: unique('Source Event'),
        type: 'CONFERENCE',
        status: 'PUBLISHED',
        startAt: new Date('2026-02-01T10:00:00.000Z'),
        endAt: new Date('2026-02-01T18:00:00.000Z'),
        timezone: 'Europe/Paris',
      },
    });
    const sourceTicket = await createTicket(client, sourceOrganization.id, sourceEvent.id);
    const participants = await Promise.all(
      Array.from({ length: 5 }, () => createParticipant(client, sourceOrganization.id)),
    );

    const manual = await createRegistration(client, {
      organizationId: sourceOrganization.id,
      eventId: sourceEvent.id,
      participantId: participants[0]!.id,
      ticketId: sourceTicket.id,
      status: 'CONFIRMED',
    });
    const imported = await createRegistration(client, {
      organizationId: sourceOrganization.id,
      eventId: sourceEvent.id,
      participantId: participants[1]!.id,
      ticketId: sourceTicket.id,
      status: 'CONFIRMED',
    });
    const cancelled = await createRegistration(client, {
      organizationId: sourceOrganization.id,
      eventId: sourceEvent.id,
      participantId: participants[2]!.id,
      ticketId: sourceTicket.id,
      status: 'CANCELLED',
    });
    const outsidePeriod = await createRegistration(client, {
      organizationId: sourceOrganization.id,
      eventId: sourceEvent.id,
      participantId: participants[3]!.id,
      ticketId: sourceTicket.id,
      status: 'CONFIRMED',
    });

    await client.registration.update({
      where: { id: imported.id },
      data: { source: 'IMPORT' },
    });
    await client.registration.updateMany({
      where: { id: { in: [manual.id, imported.id, cancelled.id] } },
      data: { registeredAt: new Date('2026-02-15T10:00:00.000Z') },
    });
    await client.registration.update({
      where: { id: outsidePeriod.id },
      data: { source: 'IMPORT', registeredAt: new Date('2026-01-15T10:00:00.000Z') },
    });

    const principal: AnalyticsPrincipal = {
      organizationId: sourceOrganization.id,
      membershipId: sourceMembership.id,
      role: 'OWNER',
    };
    const response = kpis(
      await facade.advanced(
        principal,
        {
          eventIds: [sourceEvent.id],
          from: new Date('2026-02-01T00:00:00.000Z'),
          to: new Date('2026-03-01T00:00:00.000Z'),
        },
        ['AUD-003'],
      ),
    );
    const kpi = response.get('AUD-003');
    const breakdown = new Map((kpi?.breakdown ?? []).map((item) => [item.key, item]));

    expect(kpi).toMatchObject({ status: 'OK', value: null });
    expect(breakdown.get('source:MANUAL')).toMatchObject({ count: 1, percent: 50 });
    expect(breakdown.get('source:IMPORT')).toMatchObject({ count: 1, percent: 50 });
    expect(breakdown.get('source:UNKNOWN')).toMatchObject({
      count: 0,
      percent: null,
      known: false,
    });
  });

  it('adds a comparison window and per-event results', async () => {
    const from = new Date('2026-01-01T00:00:00.000Z');
    const to = new Date('2026-02-01T00:00:00.000Z');
    const response = await facade.compare(owner, {
      eventIds: [eventAId, eventBId],
      from,
      to,
      comparePrevious: true,
    });
    const byCode = kpis(response);

    expect(response.events).toHaveLength(2);
    expect(byCode.get('REG-001')).toMatchObject({
      value: 4,
      comparison: { value: null, delta: null, status: 'N_A' },
    });
    expect(response.events[0]?.kpis.find((kpi) => kpi.code === 'REG-001')?.value).toBe(3);
  });

  it('enforces event visibility, role scope and cross-organization isolation', async () => {
    const managerScope = await facade.resolveScope(manager, { mode: 'current' });
    expect(managerScope.eventIds).toContain(eventAId);
    expect(managerScope.eventIds).not.toContain(eventBId);

    const analystScope = await facade.resolveScope(analyst, { mode: 'current' });
    expect(analystScope.eventIds).not.toContain(eventDraftId);
    expect(analystScope.eventIds).not.toContain(historicalEventId);
    expect(analystScope.eventIds).toContain(eventAId);

    const historicalScope = await facade.resolveScope(viewer, { mode: 'historical' });
    expect(historicalScope.eventIds).toContain(historicalEventId);

    await expect(
      facade.resolveScope(analyst, { mode: 'dedicated', eventStatuses: ['DRAFT'] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'AUTH_FORBIDDEN' });

    await expect(facade.event(owner, foreignEventId, {})).rejects.toMatchObject({
      statusCode: 404,
      code: 'ANALYTICS_EVENT_NOT_FOUND',
    });
  });

  it('applies the common status policy to EVENT_MANAGER and PAR-002 prior events', async () => {
    const managerOrganization = await createOrganization(client, {
      name: unique('Manager Org'),
    });
    const managerUser = await createUser(client);
    const managerMembership = await createMembership(
      client,
      managerOrganization.id,
      managerUser.id,
      'EVENT_MANAGER',
    );
    const otherManagerUser = await createUser(client);
    const otherManagerMembership = await createMembership(
      client,
      managerOrganization.id,
      otherManagerUser.id,
      'EVENT_MANAGER',
    );
    const managerPrincipal: AnalyticsPrincipal = {
      organizationId: managerOrganization.id,
      membershipId: managerMembership.id,
      role: 'EVENT_MANAGER',
    };
    const createManagerEvent = (
      status: 'PUBLISHED' | 'DRAFT' | 'CANCELLED' | 'ARCHIVED',
      startAt: string,
      assignedMembershipId: string,
      name: string,
    ) =>
      client.event.create({
        data: {
          organizationId: managerOrganization.id,
          name,
          type: 'CONFERENCE',
          status,
          startAt: new Date(startAt),
          endAt: new Date(new Date(startAt).getTime() + 8 * 60 * 60 * 1000),
          timezone: 'Europe/Paris',
          managerMembershipId: assignedMembershipId,
        },
      });

    const current = await createManagerEvent(
      'PUBLISHED',
      '2026-03-01T10:00:00.000Z',
      managerMembership.id,
      unique('Manager current'),
    );
    const draft = await createManagerEvent(
      'DRAFT',
      '2025-06-01T10:00:00.000Z',
      managerMembership.id,
      unique('Manager draft'),
    );
    const cancelled = await createManagerEvent(
      'CANCELLED',
      '2025-07-01T10:00:00.000Z',
      managerMembership.id,
      unique('Manager cancelled'),
    );
    const archived = await createManagerEvent(
      'ARCHIVED',
      '2025-05-01T10:00:00.000Z',
      managerMembership.id,
      unique('Manager archived'),
    );
    const foreign = await createManagerEvent(
      'PUBLISHED',
      '2026-03-01T10:00:00.000Z',
      otherManagerMembership.id,
      unique('Manager foreign'),
    );

    const currentTicket = await createTicket(client, managerOrganization.id, current.id);
    const draftTicket = await createTicket(client, managerOrganization.id, draft.id);
    const cancelledTicket = await createTicket(client, managerOrganization.id, cancelled.id);
    const archivedTicket = await createTicket(client, managerOrganization.id, archived.id);
    const pDraft = await createParticipant(client, managerOrganization.id);
    const pCancelled = await createParticipant(client, managerOrganization.id);
    const pArchived = await createParticipant(client, managerOrganization.id);

    for (const [participantId, ticketId] of [
      [pDraft.id, currentTicket.id],
      [pCancelled.id, currentTicket.id],
      [pArchived.id, currentTicket.id],
    ] as const) {
      const registration = await createRegistration(client, {
        organizationId: managerOrganization.id,
        eventId: current.id,
        participantId,
        ticketId,
        status: 'CONFIRMED',
      });
      await createCheckIn(client, {
        organizationId: managerOrganization.id,
        eventId: current.id,
        participantId,
        registrationId: registration.id,
      });
    }

    for (const [event, participant, ticket, checkedInAt] of [
      [draft, pDraft, draftTicket, '2025-06-01T11:00:00.000Z'],
      [cancelled, pCancelled, cancelledTicket, '2025-07-01T11:00:00.000Z'],
      [archived, pArchived, archivedTicket, '2025-05-01T11:00:00.000Z'],
    ] as const) {
      const registration = await createRegistration(client, {
        organizationId: managerOrganization.id,
        eventId: event.id,
        participantId: participant.id,
        ticketId: ticket.id,
        status: 'CONFIRMED',
      });
      await client.checkIn.create({
        data: {
          organizationId: managerOrganization.id,
          eventId: event.id,
          participantId: participant.id,
          registrationId: registration.id,
          status: 'VALID',
          source: 'MANUAL',
          checkedInAt: new Date(checkedInAt),
        },
      });
    }

    const currentScope = await facade.resolveScope(managerPrincipal, { mode: 'current' });

    expect(currentScope.eventIds).toContain(current.id);
    expect(currentScope.eventIds).not.toContain(draft.id);
    expect(currentScope.eventIds).not.toContain(cancelled.id);
    expect(currentScope.eventIds).not.toContain(archived.id);
    expect(currentScope.eventIds).not.toContain(foreign.id);

    const historicalScope = await facade.resolveScope(managerPrincipal, { mode: 'historical' });

    expect(historicalScope.eventIds).toContain(current.id);
    expect(historicalScope.eventIds).toContain(archived.id);
    expect(historicalScope.eventIds).not.toContain(draft.id);
    expect(historicalScope.eventIds).not.toContain(cancelled.id);
    expect(historicalScope.eventIds).not.toContain(foreign.id);

    await expect(
      facade.resolveScope(managerPrincipal, {
        mode: 'dedicated',
        eventStatuses: ['DRAFT'],
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'AUTH_FORBIDDEN' });
    await expect(
      facade.resolveScope(managerPrincipal, { eventIds: [draft.id] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });
    await expect(
      facade.resolveScope(managerPrincipal, { eventIds: [cancelled.id] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });
    await expect(
      facade.resolveScope(managerPrincipal, { eventIds: [foreign.id] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });

    const archivedScope = await facade.resolveScope(managerPrincipal, {
      eventIds: [archived.id],
      mode: 'historical',
    });
    expect(archivedScope.eventIds).toEqual([archived.id]);

    const returning = kpis(
      await facade.advanced(managerPrincipal, { eventIds: [current.id] }, ['PAR-002']),
    );
    expect(returning.get('PAR-002')).toMatchObject({ status: 'OK', value: 33.33 });
  });

  it('serves analytics at 50k registrations and 30k check-ins within the budget', async () => {
    const perfOrg = await createOrganization(client, { name: unique('Perf Org') });
    const perfUser = await createUser(client);
    const perfMembership = await createMembership(client, perfOrg.id, perfUser.id, 'OWNER');
    const perfEvent = await client.event.create({
      data: {
        organizationId: perfOrg.id,
        name: unique('Perf Event'),
        type: 'CONFERENCE',
        status: 'PUBLISHED',
        startAt: new Date('2026-01-01T00:00:00.000Z'),
        endAt: new Date('2026-01-01T20:00:00.000Z'),
        timezone: 'Europe/Paris',
      },
    });
    const perfTicket = await createTicket(client, perfOrg.id, perfEvent.id);

    // Bulk INSERT ... SELECT keeps the fixture fast enough to measure the query,
    // not Prisma row-by-row serialization.
    await client.$executeRawUnsafe(
      `INSERT INTO participants (id, organization_id, first_name, last_name, email, updated_at)
       SELECT gen_random_uuid(), $1::uuid, 'Perf', 'User' || g, $2 || '-perf-' || g || '@example.test', now()
       FROM generate_series(1, 50000) AS g`,
      perfOrg.id,
      perfOrg.id,
    );
    await client.$executeRawUnsafe(
      `INSERT INTO registrations (id, organization_id, event_id, participant_id, ticket_id, status, source, updated_at)
       SELECT gen_random_uuid(), $1::uuid, $2::uuid, p.id, $3::uuid, 'CONFIRMED', 'MANUAL', now()
       FROM (SELECT id FROM participants WHERE organization_id = $1::uuid ORDER BY id LIMIT 50000) p`,
      perfOrg.id,
      perfEvent.id,
      perfTicket.id,
    );
    await client.$executeRawUnsafe(
      `INSERT INTO check_ins (id, organization_id, event_id, participant_id, registration_id, status, source)
       SELECT gen_random_uuid(), r.organization_id, r.event_id, r.participant_id, r.id, 'VALID', 'MANUAL'
       FROM (
         SELECT id, organization_id, event_id, participant_id
         FROM registrations
         WHERE organization_id = $1::uuid AND event_id = $2::uuid
         ORDER BY id
         LIMIT 30000
       ) r`,
      perfOrg.id,
      perfEvent.id,
    );
    const principal: AnalyticsPrincipal = {
      organizationId: perfOrg.id,
      membershipId: perfMembership.id,
      role: 'OWNER',
    };
    const startedAt = performance.now();
    const response = await facade.advanced(principal, { eventIds: [perfEvent.id] }, [
      'REG-001',
      'CHK-001',
    ]);
    const elapsed = performance.now() - startedAt;
    const byCode = kpis(response);

    expect(byCode.get('REG-001')).toMatchObject({ value: 50_000 });
    expect(byCode.get('CHK-001')).toMatchObject({ value: 30_000 });
    expect(elapsed).toBeLessThan(10_000);
  }, 180_000);
});

describe('exports integration', () => {
  let storage: LocalPrivateStorage;
  let storageRoot: string;
  let service: ExportsService;
  let repository: ExportsRepository;
  let enqueued: string[];

  beforeAll(async () => {
    storageRoot = await mkdtemp(join(tmpdir(), 'eventpulse-exports-'));
    storage = new LocalPrivateStorage(storageRoot);
    repository = new ExportsRepository(client);
    enqueued = [];
    service = new ExportsService({
      repository,
      storage,
      facade,
      audit: new PrismaAuditWriter(client),
      clock: systemClock,
      logger,
      enqueueExport: async (exportId) => {
        enqueued.push(exportId);
      },
    });
  });

  afterAll(async () => {
    await rm(storageRoot, { recursive: true, force: true });
  });

  it('creates, generates and downloads a private CSV export', async () => {
    const body: CreateExportBody = {
      reportType: 'EVENT_PERFORMANCE',
      format: 'CSV',
      parameters: { eventIds: [eventAId] },
    };

    const created = await service.create(
      actorFor('ANALYST', analystMembershipId, analystUserId),
      body,
      'integration-key-1',
      { ipAddress: '127.0.0.1', userAgent: 'vitest' },
    );

    expect(created.created).toBe(true);
    expect(created.export).toMatchObject({
      status: 'PENDING',
      pseudonymized: true,
      reportType: 'EVENT_PERFORMANCE',
      format: 'CSV',
    });
    expect(created.export.parameters).toMatchObject({ eventIds: [eventAId] });
    expect(created.export.parameters).not.toHaveProperty('requestedByRole');
    expect(enqueued).toEqual([created.export.id]);

    const processor = createExportProcessor({
      client,
      storage,
      audit: new PrismaAuditWriter(client),
      clock: systemClock,
      logger,
      maxCompareEvents: 10,
    });
    await processor({
      data: { exportId: created.export.id, organizationId },
      attemptsMade: 0,
      opts: { attempts: 3 },
    } as never);

    const completed = await repository.findById(organizationId, created.export.id);
    expect(completed).toMatchObject({
      status: 'COMPLETED',
      pseudonymized: true,
      reportType: 'EVENT_PERFORMANCE',
    });
    expect(completed?.storageKey).toBe(`exports/${organizationId}/${created.export.id}.csv`);
    expect(Number(completed?.fileSizeBytes ?? 0)).toBeGreaterThan(0);
    expect(completed?.expiresAt?.getTime()).toBeGreaterThan(systemClock.now().getTime());

    const actor = actorFor('ANALYST', analystMembershipId, analystUserId);
    const location = await service.getDownloadLocation(actor, created.export.id, {
      ipAddress: null,
      userAgent: null,
    });
    const url = new URL(location, 'http://localhost');
    const content = await service.readContent(created.export.id, {
      expires: Number(url.searchParams.get('expires')),
      signature: url.searchParams.get('signature') ?? '',
    });
    const text = content.buffer.toString('utf8');

    expect(content.contentType).toContain('text/csv');
    expect(text).toContain('REG-001');
    expect(text).toContain('CHK-002');
    expect(text).not.toContain('@example.test');
    expect(text).not.toContain('Alice');

    const replay = await service.create(actor, body, 'integration-key-1', {
      ipAddress: null,
      userAgent: null,
    });
    expect(replay.created).toBe(false);
    expect(replay.export.id).toBe(created.export.id);
  });

  it('refuses downloads once the retention deadline has passed', async () => {
    const created = await service.create(
      actorFor('OWNER', ownerMembershipId, ownerUserId),
      {
        reportType: 'FINANCIAL',
        format: 'XLSX',
        parameters: { eventIds: [eventAId] },
      },
      undefined,
      { ipAddress: null, userAgent: null },
    );

    await repository.update(organizationId, created.export.id, {
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      service.getDownloadLocation(
        actorFor('OWNER', ownerMembershipId, ownerUserId),
        created.export.id,
        { ipAddress: null, userAgent: null },
      ),
    ).rejects.toMatchObject({ statusCode: 410, code: 'EXP_EXPIRED' });
  });
});
