import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import type { Job } from 'bullmq';
import pino from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Membership, Organization, User } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { getPrismaClient } from '../../src/database/prisma.js';
import { PrismaAuditWriter } from '../../src/modules/audit/audit.writer.js';
import { flushAuthAudits } from '../../src/modules/auth/auth.module.js';
import { PasswordService } from '../../src/modules/auth/services/password.service.js';
import { createImportProcessor } from '../../src/modules/imports/imports.processor.js';
import { systemClock } from '../../src/shared/ports/clock.port.js';
import { closeQueues, getImportsQueue } from '../../src/shared/queue/queues.js';
import { getSharedRedis } from '../../src/shared/redis/redis-connection.js';
import { getPrivateStorage } from '../../src/shared/storage/private-storage.js';
import { createTestClient } from './helpers/database.js';
import {
  createBooth,
  createBoothReservation,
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

const PASSWORD = 'imports-integration-password';
const passwords = new PasswordService();
const client = createTestClient();
const app: Express = createApp({ logger: pino({ level: 'silent' }) });

interface Account {
  user: User;
  membership: Membership;
  token: string;
}

let organization: Organization;
let owner: Account;
let manager: Account;
let analyst: Account;
let viewer: Account;
let foreignOwner: Account;

let eventAId: string;
let eventBId: string;
let eventCId: string;
let ticketAId: string;
let participantExistingEmail: string;
let participantCEmail: string;
let participantDEmail: string;
let participantFEmail: string;
let regP1Id: string;
let regP2Id: string;
let regP3Id: string;
let participantP1Email: string;
let participantP2Email: string;
let boothReservationId: string;

const queuedImportIds: string[] = [];

function authorization(account: Account) {
  return { Authorization: `Bearer ${account.token}` };
}

async function login(email: string): Promise<string> {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD });

  expect(response.status).toBe(200);

  return response.body.data.accessToken as string;
}

async function createMember(organizationId: string, role: Membership['role']): Promise<Account> {
  const user = await createUser(client);

  await client.user.update({ where: { id: user.id }, data: { passwordHash: await hash() } });

  const membership = await createMembership(client, organizationId, user.id, role);
  const token = await login(user.email);

  return { user, membership, token };
}

let passwordHash: string | undefined;

async function hash(): Promise<string> {
  passwordHash ??= await passwords.hash(PASSWORD);
  return passwordHash;
}

function csv(header: readonly string[], rows: readonly (readonly string[])[]): string {
  return [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

function upload(
  path: '/api/v1/imports' | '/api/v1/imports/preview',
  token: string,
  fields: Record<string, string>,
  content: string,
  file: { filename?: string; contentType?: string } = {},
) {
  let clientRequest = request(app).post(path).set('Authorization', `Bearer ${token}`);

  for (const [key, value] of Object.entries(fields)) {
    clientRequest = clientRequest.field(key, value);
  }

  return clientRequest.attach('file', Buffer.from(content, 'utf8'), {
    filename: file.filename ?? 'import.csv',
    contentType: file.contentType ?? 'text/csv',
  });
}

const processor = () =>
  createImportProcessor({
    client,
    storage: getPrivateStorage(),
    audit: new PrismaAuditWriter(client),
    clock: systemClock,
    logger: pino({ level: 'silent' }),
    maxRows: env.IMPORT_MAX_ROWS,
  });

function jobFor(importId: string, organizationId: string, attemptsMade = 0, attempts = 3): Job {
  return {
    data: { importId, organizationId },
    attemptsMade,
    opts: { attempts },
    updateProgress: async () => undefined,
  } as unknown as Job;
}

async function runImport(
  importId: string,
  organizationId: string,
  attemptsMade = 0,
  attempts = 3,
): Promise<void> {
  await processor()(jobFor(importId, organizationId, attemptsMade, attempts));
}

async function reloadImport(importId: string) {
  const record = await client.import.findUniqueOrThrow({ where: { id: importId } });
  return record;
}

async function auditActions(organizationId: string, resourceId: string): Promise<string[]> {
  const rows = await client.auditLog.findMany({
    where: { organizationId, resourceType: 'import', resourceId },
    orderBy: { createdAt: 'asc' },
  });

  return rows.map((row) => row.actionType);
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

  passwordHash = await hash();
  organization = await createOrganization(client);
  const ownerUser = await createUser(client);
  await client.user.update({ where: { id: ownerUser.id }, data: { passwordHash } });
  const ownerMembership = await createMembership(client, organization.id, ownerUser.id, 'OWNER');
  owner = {
    user: ownerUser,
    membership: ownerMembership,
    token: await login(ownerUser.email),
  };
  manager = await createMember(organization.id, 'EVENT_MANAGER');
  analyst = await createMember(organization.id, 'ANALYST');
  viewer = await createMember(organization.id, 'VIEWER');

  const foreignOrganization = await createOrganization(client);
  const foreignUser = await createUser(client);
  await client.user.update({ where: { id: foreignUser.id }, data: { passwordHash } });
  const foreignMembership = await createMembership(
    client,
    foreignOrganization.id,
    foreignUser.id,
    'OWNER',
  );
  foreignOwner = {
    user: foreignUser,
    membership: foreignMembership,
    token: await login(foreignUser.email),
  };

  const eventA = await createEvent(client, organization.id, {
    managerMembershipId: manager.membership.id,
  });
  eventAId = eventA.id;
  eventBId = (await createEvent(client, organization.id)).id;
  ticketAId = (await createTicket(client, organization.id, eventAId, { name: 'VIP' })).id;

  const now = Date.now();
  const eventC = await client.event.create({
    data: {
      organizationId: organization.id,
      name: unique('Check-in Event'),
      type: 'CONFERENCE',
      status: 'PUBLISHED',
      startAt: new Date(now - 30 * 60_000),
      endAt: new Date(now + 60 * 60_000),
      timezone: 'Europe/Paris',
    },
  });
  eventCId = eventC.id;
  const eventCTicket = await createTicket(client, organization.id, eventCId, { name: 'Check-in' });

  participantExistingEmail = uniqueEmail('existing');
  await createParticipant(client, organization.id, { email: participantExistingEmail });

  participantCEmail = uniqueEmail('checkin-c');
  participantDEmail = uniqueEmail('checkin-d');
  participantFEmail = uniqueEmail('checkin-f');
  const participantC = await createParticipant(client, organization.id, {
    email: participantCEmail,
  });
  const participantD = await createParticipant(client, organization.id, {
    email: participantDEmail,
  });
  const participantF = await createParticipant(client, organization.id, {
    email: participantFEmail,
  });

  await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventCId,
    participantId: participantC.id,
    ticketId: eventCTicket.id,
    status: 'CONFIRMED',
  });
  await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventCId,
    participantId: participantD.id,
    ticketId: eventCTicket.id,
    status: 'PENDING',
  });
  await createRegistration(client, {
    organizationId: organization.id,
    eventId: eventCId,
    participantId: participantF.id,
    ticketId: eventCTicket.id,
    status: 'CONFIRMED',
  });

  participantP1Email = uniqueEmail('payment-p1');
  participantP2Email = uniqueEmail('payment-p2');
  const participantP1 = await createParticipant(client, organization.id, {
    email: participantP1Email,
  });
  const participantP2 = await createParticipant(client, organization.id, {
    email: participantP2Email,
  });
  regP1Id = (
    await createRegistration(client, {
      organizationId: organization.id,
      eventId: eventAId,
      participantId: participantP1.id,
      ticketId: ticketAId,
      status: 'CONFIRMED',
    })
  ).id;
  regP2Id = (
    await createRegistration(client, {
      organizationId: organization.id,
      eventId: eventAId,
      participantId: participantP2.id,
      ticketId: ticketAId,
      status: 'CONFIRMED',
    })
  ).id;
  regP3Id = (
    await createRegistration(client, {
      organizationId: organization.id,
      eventId: eventAId,
      participantId: participantC.id,
      ticketId: ticketAId,
      status: 'CONFIRMED',
    })
  ).id;
  await createTransaction(client, {
    organizationId: organization.id,
    eventId: eventAId,
    type: 'TICKET',
    registrationId: regP1Id,
    status: 'PENDING',
    amount: '50.00',
  });

  const exhibitor = await createExhibitor(client, organization.id);
  const booth = await createBooth(client, organization.id, eventAId);
  boothReservationId = (
    await createBoothReservation(client, {
      organizationId: organization.id,
      eventId: eventAId,
      boothId: booth.id,
      exhibitorId: exhibitor.id,
    })
  ).id;
});

afterAll(async () => {
  const queue = getImportsQueue();

  for (const importId of queuedImportIds) {
    await queue.remove(importId).catch(() => undefined);
  }

  await flushAuthAudits();
  await closeQueues();
  await client.$disconnect();
  await getPrismaClient().$disconnect();
});

describe('imports access control', () => {
  it('rejects unauthenticated requests', async () => {
    const response = await request(app).get('/api/v1/imports');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('AUTH_TOKEN_MISSING');
  });

  it('forbids ANALYST and VIEWER from touching imports', async () => {
    const analystList = await request(app).get('/api/v1/imports').set(authorization(analyst));
    expect(analystList.status).toBe(403);
    expect(analystList.body.code).toBe('AUTH_FORBIDDEN');

    const viewerUpload = await upload(
      '/api/v1/imports',
      viewer.token,
      { type: 'PARTICIPANTS' },
      csv(['first_name', 'last_name', 'email'], [['Ada', 'Lovelace', uniqueEmail('viewer')]]),
    );
    expect(viewerUpload.status).toBe(403);
    expect(viewerUpload.body.code).toBe('AUTH_FORBIDDEN');
  });

  it('scopes EVENT_MANAGER uploads and reads to their event', async () => {
    const noEvent = await upload(
      '/api/v1/imports',
      manager.token,
      { type: 'PARTICIPANTS' },
      csv(['first_name', 'last_name', 'email'], [['Ada', 'Lovelace', uniqueEmail('em')]]),
    );
    expect(noEvent.status).toBe(400);
    expect(noEvent.body.code).toBe('IMP_EVENT_REQUIRED');

    const foreignEvent = await upload(
      '/api/v1/imports',
      manager.token,
      { type: 'REGISTRATIONS', eventId: eventBId },
      csv(['email', 'ticket', 'status'], [[participantP1Email, 'VIP', 'CONFIRMED']]),
    );
    expect(foreignEvent.status).toBe(403);
    expect(foreignEvent.body.code).toBe('IMP_EVENT_FORBIDDEN');

    const missingScope = await request(app).get('/api/v1/imports').set(authorization(manager));
    expect(missingScope.status).toBe(400);
    expect(missingScope.body.code).toBe('IMP_EVENT_REQUIRED');

    const otherEvent = await request(app)
      .get('/api/v1/imports')
      .query({ eventId: eventBId })
      .set(authorization(manager));
    expect(otherEvent.status).toBe(403);
    expect(otherEvent.body.code).toBe('IMP_EVENT_FORBIDDEN');
  });
});

describe('import upload validation', () => {
  it('rejects unsupported file extensions and non-multipart payloads with 415', async () => {
    const unsupportedExtension = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PARTICIPANTS' },
      'not a csv',
      {
        filename: 'participants.txt',
        contentType: 'text/csv',
      },
    );

    expect(unsupportedExtension.status).toBe(415);
    expect(unsupportedExtension.body.code).toBe('IMP_UNSUPPORTED_FORMAT');

    const json = await request(app)
      .post('/api/v1/imports')
      .set(authorization(owner))
      .send({ type: 'PARTICIPANTS' });

    expect(json.status).toBe(415);
    expect(json.body.code).toBe('IMP_UNSUPPORTED_MEDIA_TYPE');
  });

  it('rejects a header that does not match the participant schema', async () => {
    const response = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PARTICIPANTS' },
      csv(['firstname', 'lastname', 'email'], [['Ada', 'Lovelace', uniqueEmail('bad-header')]]),
    );

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('IMP_HEADER_INVALID');
  });

  it('requires an event for registrations, check-ins and payments', async () => {
    const response = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'REGISTRATIONS' },
      csv(['email', 'ticket', 'status'], [[participantP1Email, 'VIP', 'CONFIRMED']]),
    );

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('IMP_EVENT_REQUIRED');
  });
});

describe('import preview', () => {
  it('reports counts, duplicates and row errors without persisting anything', async () => {
    const before = await client.import.count({ where: { organizationId: organization.id } });
    const freshEmail = uniqueEmail('preview-fresh');
    const response = await upload(
      '/api/v1/imports/preview',
      owner.token,
      { type: 'PARTICIPANTS' },
      csv(
        ['first_name', 'last_name', 'email'],
        [
          ['Fresh', 'Person', freshEmail],
          ['Existing', 'Person', participantExistingEmail],
          ['Broken', 'Email', 'not-an-email'],
        ],
      ),
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      type: 'PARTICIPANTS',
      delimiter: ',',
      totalRows: 3,
      validRows: 2,
      invalidRows: 1,
      duplicateRows: 1,
      duplicateCheckLimited: false,
      truncated: false,
    });
    expect(response.body.data.errors).toEqual([
      {
        rowNumber: 4,
        column: 'email',
        code: 'INVALID_EMAIL',
        message: 'Invalid email format.',
      },
    ]);
    expect(response.body.data.sampleRows).toHaveLength(2);

    const after = await client.import.count({ where: { organizationId: organization.id } });
    expect(after).toBe(before);
  });
});

describe('participants import lifecycle', () => {
  const newEmail = uniqueEmail('import-new');
  let importId: string;
  let importCsv: string;
  let errorReportLocation: string;

  it('queues an import with identifiers only and returns 202 + Location', async () => {
    importCsv = csv(
      ['first_name', 'last_name', 'email'],
      [
        ['New', 'Person', newEmail],
        ['Existing', 'Person', participantExistingEmail],
        ['Broken', 'Email', 'not-an-email'],
      ],
    );

    const created = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PARTICIPANTS', duplicateStrategy: 'SKIP' },
      importCsv,
      { filename: 'participants.csv' },
    );

    expect(created.status).toBe(202);
    expect(created.headers.location).toBe(`/api/v1/imports/${created.body.data.id}`);
    expect(created.body.data).toMatchObject({
      type: 'PARTICIPANTS',
      status: 'PENDING',
      duplicateStrategy: 'SKIP',
      originalFilename: 'participants.csv',
      totalRows: 0,
      hasErrorReport: false,
    });
    expect(created.body.data).not.toHaveProperty('storageKey');
    importId = created.body.data.id as string;
    queuedImportIds.push(importId);

    const job = await getImportsQueue().getJob(importId);
    expect(job?.data).toEqual({ importId, organizationId: organization.id });
    expect(job?.name).toBe('import.process');
  });

  it('processes the file and stores counters, participants and audit events', async () => {
    await runImport(importId, organization.id);

    const record = await reloadImport(importId);
    expect(record).toMatchObject({
      status: 'COMPLETED',
      totalRows: 3,
      processedRows: 3,
      successRows: 2,
      errorRows: 1,
      errorCode: null,
      errorMessage: null,
    });
    expect(record.startedAt).not.toBeNull();
    expect(record.completedAt).not.toBeNull();
    expect(record.errorReportKey).not.toBeNull();
    expect(record.previewMetadata).toMatchObject({
      createdRows: 1,
      updatedRows: 0,
      skippedRows: 1,
      invalidRows: 0,
      errorRows: 1,
    });

    const participant = await client.participant.findFirst({
      where: { organizationId: organization.id, email: newEmail },
    });
    expect(participant?.firstName).toBe('New');

    expect(await auditActions(organization.id, importId)).toEqual([
      'IMPORT_CREATED',
      'IMPORT_STARTED',
      'IMPORT_COMPLETED',
    ]);
  });

  it('exposes the import to its tenant only', async () => {
    const found = await request(app).get(`/api/v1/imports/${importId}`).set(authorization(owner));
    expect(found.status).toBe(200);
    expect(found.body.data).toMatchObject({ id: importId, status: 'COMPLETED' });

    const foreign = await request(app)
      .get(`/api/v1/imports/${importId}`)
      .set(authorization(foreignOwner));
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe('IMP_NOT_FOUND');

    const managerRead = await request(app)
      .get(`/api/v1/imports/${importId}`)
      .set(authorization(manager));
    expect(managerRead.status).toBe(403);
    expect(managerRead.body.code).toBe('AUTH_FORBIDDEN');

    const list = await request(app)
      .get('/api/v1/imports')
      .query({ type: 'PARTICIPANTS' })
      .set(authorization(owner));
    expect(list.status).toBe(200);
    expect(list.body.data.map((item: { id: string }) => item.id)).toContain(importId);
  });

  it('generates a signed, expiring error report link', async () => {
    const redirect = await request(app)
      .get(`/api/v1/imports/${importId}/errors`)
      .set(authorization(owner))
      .redirects(0);

    expect(redirect.status).toBe(302);
    errorReportLocation = redirect.headers.location as string;
    expect(errorReportLocation).toMatch(
      new RegExp(`^/api/v1/imports/${importId}/errors/content\\?expires=\\d+&signature=`),
    );

    const content = await request(app).get(errorReportLocation);
    expect(content.status).toBe(200);
    expect(content.headers['content-type']).toContain('text/csv');
    expect(content.headers['content-disposition']).toContain(
      `attachment; filename="import-${importId}-errors.csv"`,
    );
    expect(content.text.split('\r\n')[0]).toBe('row_number;column;error_code;message');
    expect(content.text).toContain('4;email;INVALID_EMAIL;Invalid email format.');

    const tampered = await request(app).get(
      `${errorReportLocation?.replace(/signature=.*$/, 'signature=deadbeef')}`,
    );
    expect(tampered.status).toBe(403);
    expect(tampered.body.code).toBe('IMP_REPORT_LINK_INVALID');

    const expired = await request(app).get(
      `/api/v1/imports/${importId}/errors/content?expires=1&signature=deadbeef`,
    );
    expect(expired.status).toBe(403);
    expect(expired.body.code).toBe('IMP_REPORT_LINK_INVALID');
  });

  it('rejects a byte-identical re-upload, including BOM/CRLF variants', async () => {
    const duplicate = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PARTICIPANTS', duplicateStrategy: 'SKIP' },
      importCsv,
      { filename: 'renamed.csv' },
    );

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('IMP_DUPLICATE');
    expect(duplicate.body.detail ?? duplicate.body.message).toContain(importId);

    const variant = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PARTICIPANTS', duplicateStrategy: 'SKIP' },
      `\uFEFF${importCsv.replace(/\r?\n/g, '\r\n')}`,
    );
    expect(variant.status).toBe(409);
    expect(variant.body.code).toBe('IMP_DUPLICATE');
  });
});

describe('registrations import', () => {
  let importId: string;
  const createdEmail = uniqueEmail('registration-created');
  const existingEmail = uniqueEmail('registration-existing');

  beforeAll(async () => {
    await createParticipant(client, organization.id, { email: existingEmail });
  });

  it('creates registrations, creates missing participants and skips duplicates', async () => {
    const response = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'REGISTRATIONS', eventId: eventAId, duplicateStrategy: 'SKIP' },
      csv(
        ['email', 'first_name', 'last_name', 'ticket', 'status'],
        [
          [existingEmail, '', '', 'VIP', 'CONFIRMED'],
          [createdEmail, 'New', 'Registrant', 'VIP', 'CONFIRMED'],
          [existingEmail, '', '', 'VIP', 'CANCELLED'],
        ],
      ),
    );

    expect(response.status).toBe(202);
    importId = response.body.data.id as string;
    queuedImportIds.push(importId);

    await runImport(importId, organization.id);

    const record = await reloadImport(importId);
    expect(record).toMatchObject({
      status: 'COMPLETED',
      totalRows: 3,
      successRows: 3,
      errorRows: 0,
    });
    expect(record.previewMetadata).toMatchObject({ createdRows: 2, skippedRows: 1 });

    const createdParticipant = await client.participant.findFirstOrThrow({
      where: { organizationId: organization.id, email: createdEmail },
    });
    const registrations = await client.registration.findMany({
      where: {
        organizationId: organization.id,
        eventId: eventAId,
        participantId: { in: [createdParticipant.id] },
      },
    });
    expect(registrations).toHaveLength(1);
    expect(registrations[0]).toMatchObject({ status: 'CONFIRMED', source: 'IMPORT' });

    const managerList = await request(app)
      .get('/api/v1/imports')
      .query({ eventId: eventAId })
      .set(authorization(manager));
    expect(managerList.status).toBe(200);
    expect(managerList.body.data.map((item: { id: string }) => item.id)).toContain(importId);

    const managerRead = await request(app)
      .get(`/api/v1/imports/${importId}`)
      .set(authorization(manager));
    expect(managerRead.status).toBe(200);
  });

  it('updates a registration with the UPDATE strategy and rejects illegal transitions', async () => {
    const updated = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'REGISTRATIONS', eventId: eventAId, duplicateStrategy: 'UPDATE' },
      csv(['email', 'ticket', 'status'], [[existingEmail, 'VIP', 'CANCELLED']]),
    );
    expect(updated.status).toBe(202);
    queuedImportIds.push(updated.body.data.id as string);
    await runImport(updated.body.data.id as string, organization.id);

    const updatedRecord = await reloadImport(updated.body.data.id as string);
    expect(updatedRecord.status).toBe('COMPLETED');
    expect(updatedRecord.previewMetadata).toMatchObject({ updatedRows: 1 });

    const registration = await client.registration.findFirstOrThrow({
      where: {
        organizationId: organization.id,
        eventId: eventAId,
        participant: { email: existingEmail },
      },
    });
    expect(registration.status).toBe('CANCELLED');
    expect(registration.cancelledAt).not.toBeNull();

    const illegal = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'REGISTRATIONS', eventId: eventAId, duplicateStrategy: 'UPDATE' },
      csv(['email', 'ticket', 'status'], [[existingEmail, 'VIP', 'CONFIRMED']]),
    );
    expect(illegal.status).toBe(202);
    queuedImportIds.push(illegal.body.data.id as string);
    await runImport(illegal.body.data.id as string, organization.id);

    const illegalRecord = await reloadImport(illegal.body.data.id as string);
    expect(illegalRecord.status).toBe('COMPLETED');
    expect(illegalRecord.errorRows).toBe(1);
    expect(illegalRecord.previewMetadata).toMatchObject({ invalidRows: 0 });

    const report = await client.import.findUniqueOrThrow({
      where: { id: illegalRecord.id },
      select: { errorReportKey: true },
    });
    expect(report.errorReportKey).not.toBeNull();
  });

  it('reports duplicates as errors with the ERROR strategy', async () => {
    const response = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'REGISTRATIONS', eventId: eventAId, duplicateStrategy: 'ERROR' },
      csv(['email', 'ticket', 'status'], [[successfulRegistrationEmail(), 'VIP', 'CONFIRMED']]),
    );
    expect(response.status).toBe(202);
    queuedImportIds.push(response.body.data.id as string);
    await runImport(response.body.data.id as string, organization.id);

    const record = await reloadImport(response.body.data.id as string);
    expect(record.status).toBe('COMPLETED');
    expect(record).toMatchObject({ successRows: 0, errorRows: 1 });
  });

  function successfulRegistrationEmail(): string {
    return createdEmail;
  }
});

describe('check-ins import', () => {
  it('applies the shared eligibility policy and treats check-ins as append-only', async () => {
    const checkedInAt = new Date().toISOString();
    const response = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'CHECKINS', eventId: eventCId, duplicateStrategy: 'SKIP' },
      csv(
        ['email', 'checked_in_at'],
        [
          [participantCEmail, checkedInAt],
          [participantCEmail, checkedInAt],
          [participantDEmail, checkedInAt],
          [uniqueEmail('unknown-checkin'), checkedInAt],
          [participantFEmail, '2020-01-01T10:00:00Z'],
        ],
      ),
    );

    expect(response.status).toBe(202);
    const importId = response.body.data.id as string;
    queuedImportIds.push(importId);

    await runImport(importId, organization.id);

    const record = await reloadImport(importId);
    expect(record).toMatchObject({
      status: 'COMPLETED',
      totalRows: 5,
      successRows: 5,
      errorRows: 0,
    });
    expect(record.previewMetadata).toMatchObject({
      createdRows: 1,
      skippedRows: 0,
      invalidRows: 4,
    });

    const checkIns = await client.checkIn.findMany({
      where: { organizationId: organization.id, eventId: eventCId, source: 'CSV' },
      orderBy: { createdAt: 'asc' },
    });
    const valid = checkIns.filter((checkIn) => checkIn.status === 'VALID');
    expect(valid).toHaveLength(1);
    expect(valid[0]).toMatchObject({ reason: null });
    expect(
      checkIns
        .filter((checkIn) => checkIn.status === 'INVALID')
        .map((checkIn) => checkIn.reason)
        .sort(),
    ).toEqual([
      'DUPLICATE',
      'OUTSIDE_WINDOW',
      'PARTICIPANT_NOT_FOUND',
      'REGISTRATION_NOT_CONFIRMED',
    ]);

    const duplicate = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'CHECKINS', eventId: eventCId, duplicateStrategy: 'UPDATE' },
      csv(['email', 'checked_in_at'], [[participantCEmail, checkedInAt]]),
    );
    expect(duplicate.status).toBe(202);
    const duplicateImportId = duplicate.body.data.id as string;
    queuedImportIds.push(duplicateImportId);
    await runImport(duplicateImportId, organization.id);

    const duplicateRecord = await reloadImport(duplicateImportId);
    expect(duplicateRecord.status).toBe('COMPLETED');
    expect(duplicateRecord.errorRows).toBe(0);
    expect(duplicateRecord.previewMetadata).toMatchObject({ invalidRows: 1 });

    const validAfter = await client.checkIn.count({
      where: { organizationId: organization.id, eventId: eventCId, status: 'VALID' },
    });
    expect(validAfter).toBe(1);

    const duplicatesAfter = await client.checkIn.count({
      where: {
        organizationId: organization.id,
        eventId: eventCId,
        status: 'INVALID',
        reason: 'DUPLICATE',
      },
    });
    expect(duplicatesAfter).toBe(2);

    const replayed = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'CHECKINS', eventId: eventCId, duplicateStrategy: 'UPDATE' },
      csv(['email', 'checked_in_at'], [[participantCEmail, checkedInAt]]),
    );
    expect(replayed.status).toBe(409);
    expect(replayed.body.code).toBe('IMP_DUPLICATE');
    expect(
      await client.checkIn.count({
        where: { organizationId: organization.id, eventId: eventCId },
      }),
    ).toBe(checkIns.length + 1);
  });
});

describe('payments import', () => {
  it('creates payments, updates PENDING transactions and rejects invalid references', async () => {
    const paidAt = new Date().toISOString();
    const response = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PAYMENTS', eventId: eventAId, duplicateStrategy: 'SKIP' },
      csv(
        ['type', 'amount', 'status', 'email', 'registration_id', 'booth_reservation_id', 'paid_at'],
        [
          ['TICKET', '120.00', 'PAID', participantP2Email, '', '', paidAt],
          ['TICKET', '75.50', 'PAID', '', regP1Id, '', paidAt],
          ['BOOTH', '300.00', 'PAID', '', '', boothReservationId, paidAt],
          ['TICKET', '120.00', 'PAID', participantP2Email, '', '', paidAt],
          ['BOOTH', '300.00', 'PAID', '', '', randomUUID(), paidAt],
          ['TICKET', '10.00', 'PENDING', participantP2Email, '', '', paidAt],
        ],
      ),
    );

    expect(response.status).toBe(202);
    const importId = response.body.data.id as string;
    queuedImportIds.push(importId);

    await runImport(importId, organization.id);

    const record = await reloadImport(importId);
    expect(record).toMatchObject({
      status: 'COMPLETED',
      totalRows: 6,
      successRows: 4,
      errorRows: 2,
    });
    expect(record.previewMetadata).toMatchObject({
      createdRows: 2,
      updatedRows: 0,
      skippedRows: 2,
      errorRows: 2,
    });

    const created = await client.transaction.findFirstOrThrow({
      where: {
        organizationId: organization.id,
        registrationId: regP2Id,
        type: 'TICKET',
      },
    });
    expect(created).toMatchObject({ status: 'PAID' });
    expect(created.amount.toFixed(2)).toBe('120.00');
    expect(created.paidAt).not.toBeNull();

    // SKIP keeps the existing row untouched, including a PENDING transaction.
    const skipped = await client.transaction.findFirstOrThrow({
      where: { organizationId: organization.id, registrationId: regP1Id },
    });
    expect(skipped).toMatchObject({ status: 'PENDING' });
    expect(skipped.amount.toFixed(2)).toBe('50.00');
    expect(skipped.paidAt).toBeNull();

    const booth = await client.transaction.findFirstOrThrow({
      where: {
        organizationId: organization.id,
        boothReservationId,
        type: 'BOOTH',
      },
    });
    expect(booth).toMatchObject({ status: 'PAID' });
    expect(booth.amount.toFixed(2)).toBe('300.00');

    const updateResponse = await upload(
      '/api/v1/imports',
      owner.token,
      { type: 'PAYMENTS', eventId: eventAId, duplicateStrategy: 'UPDATE' },
      csv(
        ['type', 'amount', 'status', 'email', 'registration_id', 'booth_reservation_id', 'paid_at'],
        [['TICKET', '75.50', 'PAID', '', regP1Id, '', paidAt]],
      ),
    );
    expect(updateResponse.status).toBe(202);
    const updateImportId = updateResponse.body.data.id as string;
    queuedImportIds.push(updateImportId);

    await runImport(updateImportId, organization.id);

    const updateRecord = await reloadImport(updateImportId);
    expect(updateRecord.previewMetadata).toMatchObject({
      createdRows: 0,
      updatedRows: 1,
      skippedRows: 0,
      errorRows: 0,
    });

    const updated = await client.transaction.findFirstOrThrow({
      where: { organizationId: organization.id, registrationId: regP1Id },
    });
    expect(updated).toMatchObject({ status: 'PAID' });
    expect(updated.amount.toFixed(2)).toBe('75.50');
    expect(updated.paidAt).not.toBeNull();

    const stillPending = await client.transaction.count({
      where: { organizationId: organization.id, registrationId: regP3Id },
    });
    expect(stillPending).toBe(0);
  });
});

describe('import failure handling', () => {
  it('keeps the import PROCESSING on retryable attempts and marks it FAILED on the last', async () => {
    const failedImport = await client.import.create({
      data: {
        organizationId: organization.id,
        type: 'PARTICIPANTS',
        format: 'CSV',
        idempotencyKey: `${randomUUID().replace(/-/g, '')}${randomUUID().replace(/-/g, '')}`.slice(
          0,
          64,
        ),
        duplicateStrategy: 'SKIP',
        originalFilename: 'missing.csv',
        storageKey: `imports/${organization.id}/${randomUUID()}/source`,
        createdByUserId: owner.user.id,
        previewMetadata: { delimiter: ',', columns: [], totalRows: 0 },
      },
    });

    await expect(runImport(failedImport.id, organization.id, 0, 3)).rejects.toThrow(
      'The import source file is missing.',
    );

    const intermediate = await reloadImport(failedImport.id);
    expect(intermediate.status).toBe('PROCESSING');
    expect(intermediate.errorCode).toBeNull();

    await expect(runImport(failedImport.id, organization.id, 2, 3)).rejects.toThrow(
      'The import source file is missing.',
    );

    const terminal = await reloadImport(failedImport.id);
    expect(terminal.status).toBe('FAILED');
    expect(terminal.errorCode).toBe('IMPORT_SOURCE_MISSING');
    expect(terminal.errorMessage).toBe('The import source file is missing.');
    expect(terminal.completedAt).not.toBeNull();

    expect(await auditActions(organization.id, failedImport.id)).toContain('IMPORT_FAILED');
  });
});
