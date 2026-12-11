import type { Express } from 'express';
import pino from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Organization, User } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { getPrismaClient } from '../../src/database/prisma.js';
import { flushAuthAudits } from '../../src/modules/auth/auth.module.js';
import { PasswordService } from '../../src/modules/auth/services/password.service.js';
import { getSharedRedis } from '../../src/shared/redis/redis-connection.js';
import { createTestClient } from './helpers/database.js';
import {
  createMembership,
  createOrganization,
  createParticipant,
  createRegistration,
  createTicket,
  createUser,
  unique,
} from './helpers/factories.js';

const PASSWORD = 'check-in-duplicates-password';
const passwords = new PasswordService();
const client = createTestClient();
const app: Express = createApp({ logger: pino({ level: 'silent' }) });

let organization: Organization;
let owner: User;
let token: string;
let eventId: string;
let ticketId: string;
let participantId: string;
let registrationId: string;

function authorization() {
  return { Authorization: `Bearer ${token}` };
}

async function login(email: string): Promise<string> {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD });

  expect(response.status).toBe(200);

  return response.body.data.accessToken as string;
}

beforeAll(async () => {
  const redis = getSharedRedis();

  await vi.waitFor(
    () => {
      expect(redis.status).toBe('ready');
    },
    { timeout: 5_000 },
  );
  await redis.ping();

  organization = await createOrganization(client);
  owner = await createUser(client);
  await client.user.update({
    where: { id: owner.id },
    data: { passwordHash: await passwords.hash(PASSWORD) },
  });
  await createMembership(client, organization.id, owner.id, 'OWNER');
  token = await login(owner.email);

  const now = Date.now();
  const event = await client.event.create({
    data: {
      organizationId: organization.id,
      name: unique('Duplicate Check-in Event'),
      type: 'CONFERENCE',
      status: 'ONGOING',
      startAt: new Date(now - 30 * 60_000),
      endAt: new Date(now + 60 * 60_000),
      timezone: 'Europe/Paris',
    },
  });
  eventId = event.id;
  ticketId = (await createTicket(client, organization.id, eventId, { name: 'Standard' })).id;

  const participant = await createParticipant(client, organization.id);
  participantId = participant.id;
  const registration = await createRegistration(client, {
    organizationId: organization.id,
    eventId,
    participantId,
    ticketId,
    status: 'CONFIRMED',
  });
  registrationId = registration.id;
});

afterAll(async () => {
  await flushAuthAudits();
  await client.$disconnect();
  await getPrismaClient().$disconnect();
});

describe('check-in duplicate persistence', () => {
  it('records the first scan as VALID and every later scan as INVALID/DUPLICATE', async () => {
    const first = await request(app)
      .post('/api/v1/check-ins')
      .set(authorization())
      .send({ eventId, participantId, registrationId });

    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({
      eventId,
      participantId,
      registrationId,
      status: 'VALID',
      reason: null,
    });

    const second = await request(app)
      .post('/api/v1/check-ins')
      .set(authorization())
      .send({ eventId, participantId, registrationId });

    expect(second.status).toBe(201);
    expect(second.body.data).toMatchObject({
      eventId,
      participantId,
      registrationId,
      status: 'INVALID',
      reason: 'DUPLICATE',
    });
    expect(second.body.data.id).not.toBe(first.body.data.id);

    const third = await request(app)
      .post('/api/v1/check-ins')
      .set(authorization())
      .send({ eventId, participantId, registrationId });
    const fourth = await request(app)
      .post('/api/v1/check-ins')
      .set(authorization())
      .send({ eventId, participantId, registrationId });

    expect(third.status).toBe(201);
    expect(fourth.status).toBe(201);
    expect(third.body.data).toMatchObject({ status: 'INVALID', reason: 'DUPLICATE' });
    expect(fourth.body.data).toMatchObject({ status: 'INVALID', reason: 'DUPLICATE' });
    expect(
      new Set([first.body.data.id, second.body.data.id, third.body.data.id, fourth.body.data.id])
        .size,
    ).toBe(4);

    const rows = await client.checkIn.findMany({
      where: { organizationId: organization.id, eventId, participantId },
      orderBy: { createdAt: 'asc' },
    });

    expect(rows.filter((row) => row.status === 'VALID')).toHaveLength(1);
    expect(
      rows.filter((row) => row.status === 'INVALID' && row.reason === 'DUPLICATE'),
    ).toHaveLength(3);
    expect(rows.find((row) => row.id === first.body.data.id)).toMatchObject({
      status: 'VALID',
      reason: null,
    });
  });

  it('counts every duplicate in KPI-CHK-004 without inflating attendance', async () => {
    const response = await request(app)
      .get(`/api/v1/analytics/events/${eventId}`)
      .set(authorization());

    expect(response.status).toBe(200);

    const kpis = new Map<string, Record<string, unknown>>(
      (response.body.data.kpis as Array<Record<string, unknown>>).map((kpi) => [
        kpi.code as string,
        kpi,
      ]),
    );

    expect(kpis.get('CHK-001')).toMatchObject({ status: 'OK', value: 1 });
    expect(kpis.get('CHK-002')).toMatchObject({ status: 'OK', value: 100 });
    expect(kpis.get('CHK-005')).toMatchObject({ status: 'OK', value: 1 });
    expect(kpis.get('CHK-004')).toMatchObject({ status: 'OK', value: 3 });

    const breakdown = kpis.get('CHK-004')?.breakdown as Array<{ key: string; count: number }>;
    expect(breakdown.find((item) => item.key === 'DUPLICATE')).toMatchObject({ count: 3 });
    expect(
      breakdown.filter((item) => item.key !== 'DUPLICATE').every((item) => item.count === 0),
    ).toBe(true);
  });

  it('keeps exactly one VALID check-in under concurrent scans', async () => {
    const participant = await createParticipant(client, organization.id);
    const registration = await createRegistration(client, {
      organizationId: organization.id,
      eventId,
      participantId: participant.id,
      ticketId,
      status: 'CONFIRMED',
    });

    const [first, second] = await Promise.all([
      request(app)
        .post('/api/v1/check-ins')
        .set(authorization())
        .send({ eventId, participantId: participant.id, registrationId: registration.id }),
      request(app)
        .post('/api/v1/check-ins')
        .set(authorization())
        .send({ eventId, participantId: participant.id, registrationId: registration.id }),
    ]);

    expect([first.status, second.status]).toEqual([201, 201]);

    const outcomes = [first.body.data, second.body.data].map(
      (row: { status: string; reason: string | null }) => `${row.status}:${row.reason ?? 'none'}`,
    );

    expect(outcomes.sort()).toEqual(['INVALID:DUPLICATE', 'VALID:none']);

    const rows = await client.checkIn.findMany({
      where: { organizationId: organization.id, eventId, participantId: participant.id },
    });

    expect(rows.filter((row) => row.status === 'VALID')).toHaveLength(1);
    expect(
      rows.filter((row) => row.status === 'INVALID' && row.reason === 'DUPLICATE'),
    ).toHaveLength(1);
  });
});
