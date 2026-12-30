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
  const completedAt = new Date('2026-01-01T00:00:00.000Z');

  function candidate(
    id: string,
    overrides: {
      organizationId?: string;
      storageKey?: string | null;
      errorReportKey?: string | null;
      completedAt?: Date;
    } = {},
  ) {
    return {
      id,
      organizationId: ORG_A,
      storageKey: `imports/${id}/source`,
      errorReportKey: null,
      completedAt,
      ...overrides,
    };
  }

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

  it('deletes both files, clears both references and audits the purged imports', async () => {
    const sequence: string[] = [];

    const candidates = [
      candidate('i1', {
        errorReportKey: 'imports/i1/errors',
      }),
      candidate('i2'),
    ];

    const findMany = vi
      .fn()
      .mockResolvedValueOnce(candidates)
      .mockResolvedValue([]);

    const update = vi.fn(async ({ where, data }: {
      where: { id: string };
      data: { storageKey: null; errorReportKey: null };
    }) => {
      expect(data).toEqual({
        storageKey: null,
        errorReportKey: null,
      });

      sequence.push(`clear:${where.id}`);
      return {};
    });

    const storage = {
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
      'delete:imports/i1/source',
      'delete:imports/i1/errors',
      'clear:i1',
      'delete:imports/i2/source',
      'clear:i2',
    ]);

    expect(update).toHaveBeenCalledTimes(2);

    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_A,
        actionType: 'IMPORT_FILES_PURGED',
        metadata: { count: 2, retentionDays: 7 },
      }),
    );
  });

  it('clears references even when storage objects are already absent', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        candidate('i1', {
          errorReportKey: 'imports/i1/errors',
        }),
      ])
      .mockResolvedValue([]);

    const update = vi.fn(async () => ({}));

    const storage = {
      exists: vi.fn(async () => false),
      delete: vi.fn(async () => undefined),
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

    expect(storage.exists).not.toHaveBeenCalled();
    expect(storage.delete).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'i1', organizationId: ORG_A },
        data: {
          storageKey: null,
          errorReportKey: null,
        },
      }),
    );

    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: 'IMPORT_FILES_PURGED',
        metadata: { count: 1, retentionDays: 7 },
      }),
    );
  });

  it('continues processing after a file deletion failure', async () => {
    const candidates = [
      candidate('i1'),
      candidate('i2'),
    ];

    const findMany = vi
      .fn()
      .mockResolvedValueOnce(candidates)
      .mockResolvedValue([]);

    const update = vi.fn(async () => ({}));

    const storage = {
      delete: vi.fn(async (key: string) => {
        if (key === 'imports/i1/source') {
          throw new Error('Storage unavailable');
        }
      }),
    };

    const log = logger();
    const auditPort = audit();

    const processor = createImportFilePurgeProcessor({
      client: { import: { findMany, update } } as unknown as PrismaClient,
      storage: storage as unknown as PrivateStorage,
      audit: auditPort as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: log,
      retentionDays: 7,
    });

    await processor({} as never);

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'i2', organizationId: ORG_A },
        data: {
          storageKey: null,
          errorReportKey: null,
        },
      }),
    );

    expect(log.error).toHaveBeenCalled();

    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: 'IMPORT_FILES_PURGED',
        metadata: { count: 1, retentionDays: 7 },
      }),
    );
  });

  it('does not count an import when the database reference update fails', async () => {
    const candidates = [
      candidate('i1'),
      candidate('i2'),
    ];

    const findMany = vi
      .fn()
      .mockResolvedValueOnce(candidates)
      .mockResolvedValue([]);

    const update = vi
      .fn()
      .mockRejectedValueOnce(new Error('Database unavailable'))
      .mockResolvedValueOnce({});

    const storage = {
      delete: vi.fn(async () => undefined),
    };

    const log = logger();
    const auditPort = audit();

    const processor = createImportFilePurgeProcessor({
      client: { import: { findMany, update } } as unknown as PrismaClient,
      storage: storage as unknown as PrivateStorage,
      audit: auditPort as unknown as AuditPort,
      clock: { now: () => NOW },
      logger: log,
      retentionDays: 7,
    });

    await processor({} as never);

    expect(storage.delete).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledTimes(2);
    expect(log.error).toHaveBeenCalled();

    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: 'IMPORT_FILES_PURGED',
        metadata: { count: 1, retentionDays: 7 },
      }),
    );
  });

  it('continues with subsequent batches using the cursor', async () => {
    const firstBatch = Array.from(
      { length: 100 },
      (_, index) => candidate(`import-${String(index).padStart(3, '0')}`),
    );

    const secondBatch = [candidate('import-100')];

    const findMany = vi
      .fn()
      .mockResolvedValueOnce(firstBatch)
      .mockResolvedValueOnce(secondBatch)
      .mockResolvedValue([]);

    const update = vi.fn(async () => ({}));
    const storage = {
      delete: vi.fn(async () => undefined),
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

    expect(findMany).toHaveBeenCalledTimes(3);
    expect(storage.delete).toHaveBeenCalledTimes(101);
    expect(update).toHaveBeenCalledTimes(101);

    const secondQuery = findMany.mock.calls[1]?.[0] as {
      take: number;
      where: {
        AND: Array<Record<string, unknown>>;
      };
    };

    expect(secondQuery.take).toBe(100);

    expect(secondQuery.where.AND).toContainEqual({
      OR: [
        { storageKey: { not: null } },
        { errorReportKey: { not: null } },
      ],
    });

    expect(secondQuery.where.AND).toContainEqual({
      OR: [
        { completedAt: { gt: completedAt } },
        {
          completedAt,
          id: { gt: 'import-099' },
        },
      ],
    });

    expect(auditPort.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: 'IMPORT_FILES_PURGED',
        metadata: { count: 101, retentionDays: 7 },
      }),
    );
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
