import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import type { Logger } from 'pino';
import type { AuditPort } from '../../../src/shared/ports/audit.port.js';
import type { PrivateStorage } from '../../../src/shared/storage/private-storage.js';
import { createExportPurgeProcessor } from '../../../src/modules/maintenance/export-purge.processor.js';
import { createImportFilePurgeProcessor } from '../../../src/modules/maintenance/import-file-purge.processor.js';
import { createPasswordResetCleanupProcessor } from '../../../src/modules/maintenance/password-reset-cleanup.processor.js';
import { createSessionCleanupProcessor } from '../../../src/modules/maintenance/session-cleanup.processor.js';

const NOW = new Date('2026-06-01T00:00:00.000Z');
const ORG_A = '00000000-0000-4000-8000-000000000001';
const ORG_B = '00000000-0000-4000-8000-000000000002';

function logger(): Logger {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as Logger;
}

function audit(): { record: ReturnType<typeof vi.fn> } {
  return { record: vi.fn(async () => undefined) };
}

describe('export purge processor', () => {
  it('deletes the object before marking the export EXPIRED and skips failed deletions', async () => {
    const sequence: string[] = [];
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        { id: 'e1', organizationId: ORG_A, storageKey: 'exports/a/e1.csv' },
        { id: 'e2', organizationId: ORG_A, storageKey: null },
        { id: 'e3', organizationId: ORG_B, storageKey: 'exports/b/e3.csv' },
      ])
      .mockResolvedValue([]);
    const updateMany = vi.fn(async ({ where }: { where: { id: string } }) => {
      sequence.push(`expire:${where.id}`);
      return { count: 1 };
    });
    const storage = {
      delete: vi.fn(async (key: string) => {
        if (key === 'exports/b/e3.csv') {
          throw new Error('disk busy');
        }

        sequence.push(`delete:${key}`);
      }),
    };
    const auditPort = audit();

    const processor = createExportPurgeProcessor({
      client: { export: { findMany, updateMany } } as unknown as PrismaClient,
      storage: storage as unknown as PrivateStorage,
      audit: auditPort as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: logger(),
    });

    await processor({} as never);

    expect(sequence).toEqual(['delete:exports/a/e1.csv', 'expire:e1', 'expire:e2']);
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_A,
        actionType: 'EXPORT_FILES_PURGED',
        metadata: { count: 2 },
      }),
    );
  });
});

describe('import file purge processor', () => {
  it('is a no-op when no import retention policy is configured', async () => {
    const importFindMany = vi.fn();
    const log = logger();
    const processor = createImportFilePurgeProcessor({
      client: { import: { findMany: importFindMany } } as unknown as PrismaClient,
      storage: {} as PrivateStorage,
      audit: audit() as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: log,
      retentionDays: undefined,
    });

    await processor({} as never);

    expect(importFindMany).not.toHaveBeenCalled();
    expect(log.warn).toHaveBeenCalled();
  });

  it('deletes source and error report, clears the report key and audits once', async () => {
    const sequence: string[] = [];
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'i1',
          organizationId: ORG_A,
          storageKey: 'imports/a/i1/source',
          errorReportKey: 'imports/a/i1/errors',
        },
        {
          id: 'i2',
          organizationId: ORG_A,
          storageKey: 'imports/a/i2/source',
          errorReportKey: null,
        },
      ])
      .mockResolvedValue([]);
    const update = vi.fn(async ({ where }: { where: { id: string } }) => {
      sequence.push(`clear-report:${where.id}`);
      return {};
    });
    const storage = {
      exists: vi.fn(async () => true),
      delete: vi.fn(async (key: string) => {
        sequence.push(`delete:${key}`);
      }),
    };
    const auditPort = audit();

    const processor = createImportFilePurgeProcessor({
      client: { import: { findMany, update } } as unknown as PrismaClient,
      storage: storage as unknown as PrivateStorage,
      audit: auditPort as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: logger(),
      retentionDays: 7,
    });

    await processor({} as never);

    expect(sequence).toEqual([
      'delete:imports/a/i1/source',
      'delete:imports/a/i1/errors',
      'clear-report:i1',
      'delete:imports/a/i2/source',
    ]);
    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: 'IMPORT_FILES_PURGED',
        metadata: { count: 2, retentionDays: 7 },
      }),
    );
  });

  it('skips already-purged files without counting or clearing them twice', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'i1',
        organizationId: ORG_A,
        storageKey: 'imports/a/i1/source',
        errorReportKey: 'imports/a/i1/errors',
      },
    ]);
    const storage = {
      exists: vi.fn(async () => false),
      delete: vi.fn(async () => undefined),
    };
    const update = vi.fn();
    const auditPort = audit();

    const processor = createImportFilePurgeProcessor({
      client: { import: { findMany, update } } as unknown as PrismaClient,
      storage: storage as unknown as PrivateStorage,
      audit: auditPort as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: logger(),
      retentionDays: 7,
    });

    await processor({} as never);

    expect(storage.delete).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(auditPort.record).not.toHaveBeenCalled();
  });
});

describe('session and password-reset cleanup', () => {
  it('deletes expired sessions in batches and audits per organization', async () => {
    const firstBatch = [
      ...Array.from({ length: 499 }, () => ({ organization_id: ORG_A })),
      { organization_id: null },
    ];
    const queryRaw = vi
      .fn()
      .mockResolvedValueOnce(firstBatch)
      .mockResolvedValueOnce([{ organization_id: ORG_B }])
      .mockResolvedValue([]);
    const auditPort = audit();

    const processor = createSessionCleanupProcessor({
      client: { $queryRaw: queryRaw } as unknown as PrismaClient,
      audit: auditPort as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: logger(),
      retentionDays: 30,
    });

    await processor({} as never);

    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_A,
        actionType: 'SESSIONS_PURGED',
        metadata: { count: 499, retentionDays: 30 },
      }),
    );
    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: ORG_B, metadata: { count: 1, retentionDays: 30 } }),
    );
  });

  it('purges password-reset tokens without organization audit', async () => {
    const queryRaw = vi
      .fn()
      .mockResolvedValueOnce(Array.from({ length: 500 }, (_, index) => ({ id: `t${index}` })))
      .mockResolvedValueOnce([{ id: 't500' }, { id: 't501' }])
      .mockResolvedValue([]);
    const log = logger();

    const processor = createPasswordResetCleanupProcessor({
      client: { $queryRaw: queryRaw } as unknown as PrismaClient,
      clock: { now: () => NOW },
      logger: log,
      retentionDays: 7,
    });

    await processor({} as never);

    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(log.info).toHaveBeenCalledWith(
      { totalDeleted: 502, retentionDays: 7 },
      'Expired password-reset token cleanup completed',
    );
  });
});
