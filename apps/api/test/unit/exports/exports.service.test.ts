import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Export, Role } from '@prisma/client';
import type { Logger } from 'pino';
import type { AuditPort } from '../../../src/shared/ports/audit.port.js';
import type { PrivateStorage } from '../../../src/shared/storage/private-storage.js';
import { StorageObjectNotFoundError } from '../../../src/shared/storage/private-storage.js';
import { createSignedUrlToken } from '../../../src/shared/storage/signed-url.js';
import type { ActorContext } from '../../../src/shared/types/actor-context.js';
import type { AnalyticsFacade } from '../../../src/modules/analytics/analytics.facade.js';
import type { ExportsRepository } from '../../../src/modules/exports/exports.repository.js';
import type { CreateExportBody } from '../../../src/modules/exports/exports.schemas.js';
import { ExportsService } from '../../../src/modules/exports/exports.service.js';

const ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001';
const EVENT_A = '00000000-0000-4000-8000-000000000101';
const EVENT_B = '00000000-0000-4000-8000-000000000102';
const USER_ID = '00000000-0000-4000-8000-000000000201';
const OTHER_USER_ID = '00000000-0000-4000-8000-000000000202';
const EXPORT_ID = '00000000-0000-4000-8000-000000000301';
const MEMBERSHIP_ID = '00000000-0000-4000-8000-000000000010';
const NOW = new Date('2026-06-01T12:00:00.000Z');
const METADATA = { ipAddress: '127.0.0.1', userAgent: 'vitest' };

function actor(role: Role, userId = USER_ID): ActorContext {
  return {
    userId,
    sessionId: 'session',
    organizationId: ORGANIZATION_ID,
    membershipId: MEMBERSHIP_ID,
    roleHint: role,
    tokenId: 'token',
    role,
  };
}

function exportRecord(overrides: Partial<Export> = {}): Export {
  return {
    id: EXPORT_ID,
    organizationId: ORGANIZATION_ID,
    requestedByUserId: USER_ID,
    reportType: 'EVENT_PERFORMANCE',
    format: 'CSV',
    status: 'COMPLETED',
    parameters: {
      eventIds: [EVENT_A],
      requestedByRole: 'OWNER',
      membershipId: MEMBERSHIP_ID,
    },
    pseudonymized: false,
    storageKey: `exports/${ORGANIZATION_ID}/${EXPORT_ID}.csv`,
    fileSizeBytes: BigInt(4),
    expiresAt: new Date('2026-07-01T12:00:00.000Z'),
    generatedAt: NOW,
    downloadedAt: null,
    errorMessage: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function createBody(overrides: Partial<CreateExportBody> = {}): CreateExportBody {
  return {
    reportType: 'EVENT_PERFORMANCE',
    format: 'CSV',
    parameters: { eventIds: [EVENT_A], mode: 'current' },
    ...overrides,
  };
}

interface Harness {
  service: ExportsService;
  repository: {
    create: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    findByIdUnscoped: ReturnType<typeof vi.fn>;
    findByIdempotencyKey: ReturnType<typeof vi.fn>;
    list: ReturnType<typeof vi.fn>;
  };
  enqueueExport: ReturnType<typeof vi.fn>;
  audit: { record: ReturnType<typeof vi.fn> };
  storage: {
    getBuffer: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    exists: ReturnType<typeof vi.fn>;
    getStream: ReturnType<typeof vi.fn>;
    size: ReturnType<typeof vi.fn>;
  };
  resolveScope: ReturnType<typeof vi.fn>;
}

function harness(record: Export | null = null): Harness {
  const repository = {
    create: vi.fn(
      async (data: {
        parameters: Record<string, unknown>;
        pseudonymized: boolean;
        requestedByUserId: string;
      }) =>
        exportRecord({
          status: 'PENDING',
          storageKey: null,
          fileSizeBytes: null,
          expiresAt: null,
          generatedAt: null,
          parameters: data.parameters as Export['parameters'],
          pseudonymized: data.pseudonymized,
          requestedByUserId: data.requestedByUserId,
        }),
    ),
    delete: vi.fn(async () => undefined),
    update: vi.fn(async () => record ?? exportRecord()),
    findById: vi.fn(async () => record),
    findByIdUnscoped: vi.fn(async () => repository.findById()),
    findByIdempotencyKey: vi.fn(async () => null),
    list: vi.fn(async () => []),
  };
  const enqueueExport = vi.fn(async () => undefined);
  const audit = { record: vi.fn(async () => undefined) };
  const storage = {
    getBuffer: vi.fn(async () => Buffer.from('code,name\nREG-001,42\n')),
    put: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
    exists: vi.fn(async () => true),
    getStream: vi.fn(),
    size: vi.fn(async () => 4),
  };
  const resolveScope = vi.fn(async () => ({
    principal: actor('OWNER'),
    mode: 'current',
    events: [],
    eventIds: [EVENT_A, EVENT_B],
    eventType: null,
    timezone: 'Europe/Paris',
  }));

  const service = new ExportsService({
    repository: repository as unknown as ExportsRepository,
    storage: storage as unknown as PrivateStorage,
    facade: { resolveScope } as unknown as AnalyticsFacade,
    audit: audit as unknown as AuditPort,
    clock: { now: () => NOW },
    logger: { error: vi.fn() } as unknown as Logger,
    enqueueExport,
  });

  return { service, repository, enqueueExport, audit, storage, resolveScope };
}

describe('ExportsService', () => {
  let h: Harness;

  beforeEach(() => {
    h = harness();
  });

  it('forbids VIEWER from creating, listing or reading exports', async () => {
    await expect(
      h.service.create(actor('VIEWER'), createBody(), undefined, METADATA),
    ).rejects.toMatchObject({ statusCode: 403, code: 'AUTH_FORBIDDEN' });

    await expect(h.service.list(actor('VIEWER'), { limit: 25 })).rejects.toMatchObject({
      statusCode: 403,
    });

    expect(h.repository.create).not.toHaveBeenCalled();
    expect(h.enqueueExport).not.toHaveBeenCalled();
  });

  it('freezes the resolved scope and forces pseudonymization for ANALYST', async () => {
    const result = await h.service.create(actor('ANALYST'), createBody(), 'key-1', METADATA);

    expect(result.created).toBe(true);
    expect(result.export.pseudonymized).toBe(true);
    expect(result.export.parameters).toMatchObject({
      eventIds: [EVENT_A, EVENT_B],
      mode: 'current',
    });
    expect(result.export.parameters).not.toHaveProperty('requestedByRole');
    expect(result.export.parameters).not.toHaveProperty('idempotencyKey');

    const created = h.repository.create.mock.calls[0]?.[0] as {
      parameters: Record<string, unknown>;
    };
    expect(created.parameters).toMatchObject({
      eventIds: [EVENT_A, EVENT_B],
      requestedByRole: 'ANALYST',
      membershipId: MEMBERSHIP_ID,
      idempotencyKey: 'key-1',
    });
    expect(h.enqueueExport).toHaveBeenCalledWith(EXPORT_ID, ORGANIZATION_ID);
    expect(h.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: 'EXPORT_REQUESTED', result: 'SUCCESS' }),
    );
  });

  it('keeps OWNER and ADMIN exports non-pseudonymized', async () => {
    const result = await h.service.create(actor('OWNER'), createBody(), undefined, METADATA);

    expect(result.export.pseudonymized).toBe(false);
  });

  it('replays an existing idempotent export and rejects a mismatched one', async () => {
    const existing = exportRecord();

    h.repository.findByIdempotencyKey.mockResolvedValueOnce(existing);
    const replayed = await h.service.create(actor('OWNER'), createBody(), 'key-1', METADATA);

    expect(replayed).toMatchObject({ created: false, export: { id: EXPORT_ID } });
    expect(h.repository.create).not.toHaveBeenCalled();

    h.repository.findByIdempotencyKey.mockResolvedValueOnce(existing);
    await expect(
      h.service.create(actor('OWNER'), createBody({ format: 'PDF' }), 'key-1', METADATA),
    ).rejects.toMatchObject({ statusCode: 409, code: 'EXP_IDEMPOTENCY_CONFLICT' });
  });

  it('rolls back the record and reports queue unavailability when enqueueing fails', async () => {
    h.enqueueExport.mockRejectedValueOnce(new Error('redis down'));

    await expect(
      h.service.create(actor('OWNER'), createBody(), undefined, METADATA),
    ).rejects.toMatchObject({ statusCode: 503, code: 'EXP_QUEUE_UNAVAILABLE' });

    expect(h.repository.delete).toHaveBeenCalledWith(ORGANIZATION_ID, EXPORT_ID);
    expect(h.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ actionType: 'EXPORT_REQUEST_FAILED', result: 'FAILURE' }),
    );
  });

  it('hides other users exports from EVENT_MANAGER and ANALYST', async () => {
    h.repository.findById.mockResolvedValueOnce(exportRecord({ requestedByUserId: OTHER_USER_ID }));

    await expect(h.service.get(actor('EVENT_MANAGER'), EXPORT_ID)).rejects.toMatchObject({
      statusCode: 404,
      code: 'EXP_NOT_FOUND',
    });

    h.repository.findById.mockResolvedValueOnce(exportRecord({ requestedByUserId: OTHER_USER_ID }));
    await expect(h.service.get(actor('ANALYST'), EXPORT_ID)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it('returns a scoped 404 for an export of another organization', async () => {
    h.repository.findById.mockResolvedValueOnce(null);

    await expect(h.service.get(actor('OWNER'), EXPORT_ID)).rejects.toMatchObject({
      statusCode: 404,
      code: 'EXP_NOT_FOUND',
    });
  });

  it('issues a signed download link and serves the stored file', async () => {
    h.repository.findById.mockResolvedValue(exportRecord());

    const location = await h.service.getDownloadLocation(actor('OWNER'), EXPORT_ID, METADATA);
    expect(location).toMatch(
      new RegExp(`^/api/v1/exports/${EXPORT_ID}/content\\?expires=\\d+&signature=`),
    );

    const url = new URL(location, 'http://localhost');
    const content = await h.service.readContent(
      EXPORT_ID,
      {
        expires: Number(url.searchParams.get('expires')),
        signature: url.searchParams.get('signature') ?? '',
      },
      NOW,
    );

    expect(content.contentType).toContain('text/csv');
    expect(content.filename).toBe(`export-${EXPORT_ID}.csv`);
    expect(content.buffer.toString()).toContain('REG-001');
    expect(h.repository.update).toHaveBeenCalledWith(ORGANIZATION_ID, EXPORT_ID, {
      downloadedAt: NOW,
    });
  });

  it('rejects tampered signatures and expired links', async () => {
    h.repository.findById.mockResolvedValue(exportRecord());

    await expect(
      h.service.readContent(EXPORT_ID, { expires: 1780000000, signature: 'deadbeef' }, NOW),
    ).rejects.toMatchObject({ statusCode: 403, code: 'EXP_LINK_INVALID' });

    const expiredAt = Math.floor(NOW.getTime() / 1000) - 60;
    const signature = createSignedUrlToken({
      resource: 'exports',
      id: EXPORT_ID,
      expiresAt: expiredAt,
    });

    await expect(
      h.service.readContent(EXPORT_ID, { expires: expiredAt, signature }, NOW),
    ).rejects.toMatchObject({ statusCode: 403, code: 'EXP_LINK_INVALID' });
  });

  it('rejects download while not ready, failed or expired', async () => {
    h.repository.findById.mockResolvedValue(exportRecord({ status: 'PENDING' }));
    await expect(
      h.service.getDownloadLocation(actor('OWNER'), EXPORT_ID, METADATA),
    ).rejects.toMatchObject({ statusCode: 409, code: 'EXP_NOT_READY' });

    h.repository.findById.mockResolvedValue(exportRecord({ status: 'FAILED' }));
    await expect(
      h.service.getDownloadLocation(actor('OWNER'), EXPORT_ID, METADATA),
    ).rejects.toMatchObject({ statusCode: 409, code: 'EXP_FAILED' });

    h.repository.findById.mockResolvedValue(
      exportRecord({ expiresAt: new Date('2026-05-01T00:00:00.000Z') }),
    );
    await expect(
      h.service.getDownloadLocation(actor('OWNER'), EXPORT_ID, METADATA),
    ).rejects.toMatchObject({ statusCode: 410, code: 'EXP_EXPIRED' });

    h.repository.findById.mockResolvedValue(exportRecord({ status: 'EXPIRED' }));
    await expect(
      h.service.getDownloadLocation(actor('OWNER'), EXPORT_ID, METADATA),
    ).rejects.toMatchObject({ statusCode: 410, code: 'EXP_EXPIRED' });
  });

  it('reports a missing storage object as a gone file', async () => {
    h.repository.findById.mockResolvedValue(exportRecord());
    h.storage.getBuffer.mockRejectedValueOnce(
      new StorageObjectNotFoundError(`exports/${ORGANIZATION_ID}/${EXPORT_ID}.csv`),
    );

    const location = await h.service.getDownloadLocation(actor('OWNER'), EXPORT_ID, METADATA);
    const url = new URL(location, 'http://localhost');

    await expect(
      h.service.readContent(
        EXPORT_ID,
        {
          expires: Number(url.searchParams.get('expires')),
          signature: url.searchParams.get('signature') ?? '',
        },
        NOW,
      ),
    ).rejects.toMatchObject({ statusCode: 410, code: 'EXP_FILE_MISSING' });
  });
});
