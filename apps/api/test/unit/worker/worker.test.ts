import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from 'pino';

const state = vi.hoisted(() => {
  const logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    fatal: vi.fn(),
  };
  const client = {
    $connect: vi.fn(async () => undefined),
    $disconnect: vi.fn(async () => undefined),
  };
  const runtime = {
    role: 'imports',
    workers: [{ name: 'imports' }, { name: 'exports' }, { name: 'maintenance' }],
    close: vi.fn(async () => undefined),
  };

  return {
    logger,
    client,
    runtime,
    createRuntime: vi.fn(async () => runtime),
    registerProcessors: vi.fn(),
    closeQueues: vi.fn(async () => undefined),
    closeRedis: vi.fn(async () => undefined),
    ensureSchedules: vi.fn(async () => undefined),
    maintenanceQueue: { name: 'maintenance' },
    invitationsQueue: {
      upsertJobScheduler: vi.fn(async () => undefined),
    },
  };
});

vi.mock('../../../src/config/logger.js', () => ({ logger: state.logger }));
vi.mock('../../../src/database/prisma.js', () => ({
  getPrismaClient: () => state.client,
}));
vi.mock('../../../src/worker/worker-runtime.js', () => ({
  createWorkerRuntime: state.createRuntime,
}));
vi.mock('../../../src/worker/register-processors.js', () => ({
  registerDefaultProcessors: state.registerProcessors,
}));
vi.mock('../../../src/shared/queue/queues.js', () => ({
  closeQueues: state.closeQueues,
  getMaintenanceQueue: () => state.maintenanceQueue,
  getInvitationsQueue: () => state.invitationsQueue,
}));
vi.mock('../../../src/shared/redis/redis-connection.js', () => ({
  closeSharedRedis: state.closeRedis,
}));
vi.mock('../../../src/worker/maintenance-scheduler.js', () => ({
  ensureMaintenanceSchedules: state.ensureSchedules,
}));

const { env } = await import('../../../src/config/env.js');
const { registerWorkerShutdownHandlers, startWorker } =
  await import('../../../src/worker/worker.js');

function customLogger(): Logger {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn(), fatal: vi.fn() } as unknown as Logger;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.createRuntime.mockImplementation(async () => state.runtime);
  state.client.$connect.mockResolvedValue(undefined);
  state.client.$disconnect.mockResolvedValue(undefined);
  state.runtime.close.mockResolvedValue(undefined);
  state.closeQueues.mockResolvedValue(undefined);
  state.closeRedis.mockResolvedValue(undefined);
  state.ensureSchedules.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('startWorker', () => {
  it('connects the database, registers processors and starts only the role queues', async () => {
    const handle = await startWorker({ role: 'imports' });

    expect(state.client.$connect).toHaveBeenCalledTimes(1);
    expect(state.registerProcessors).toHaveBeenCalledWith(state.client);
    expect(state.createRuntime).toHaveBeenCalledWith({
      role: 'imports',
      logger: state.logger,
      resolveProcessor: expect.any(Function),
    });
    expect(state.ensureSchedules).not.toHaveBeenCalled();
    expect(handle.runtime).toBe(state.runtime);
    expect(state.logger.info).toHaveBeenCalledWith(
      {
        role: 'imports',
        queues: ['imports', 'exports', 'maintenance'],
        queuePrefix: env.QUEUE_PREFIX,
      },
      'Worker started',
    );
  });

  it('skips the database connection when requested', async () => {
    await startWorker({ role: 'imports', connectDatabase: false });

    expect(state.client.$connect).not.toHaveBeenCalled();
  });

  it('schedules maintenance jobs for the maintenance and all roles', async () => {
    await startWorker({ role: 'maintenance' });

    expect(state.ensureSchedules).toHaveBeenCalledWith(state.maintenanceQueue, state.logger, {
      importFileRetentionEnabled: env.IMPORT_FILE_RETENTION_DAYS !== undefined,
    });

    await startWorker({ role: 'all' });

    expect(state.ensureSchedules).toHaveBeenCalledTimes(2);
  });

  it('does not schedule maintenance for imports and exports workers', async () => {
    await startWorker({ role: 'imports' });
    await startWorker({ role: 'exports' });

    expect(state.ensureSchedules).not.toHaveBeenCalled();
  });

  it('uses the injected logger', async () => {
    const logger = customLogger();

    const handle = await startWorker({ role: 'imports', logger });

    expect(state.createRuntime).toHaveBeenCalledWith(expect.objectContaining({ logger }));
    expect(logger.info).toHaveBeenCalledWith(expect.anything(), 'Worker started');
    expect(state.logger.info).not.toHaveBeenCalled();
    await handle.shutdown();
  });
});

describe('worker shutdown', () => {
  it('leaves shared resources open when the caller owns their lifecycle', async () => {
    const handle = await startWorker({
      role: 'imports',
      connectDatabase: false,
      ownsSharedResources: false,
    });

    await handle.shutdown('combined-process-test');

    expect(state.runtime.close).toHaveBeenCalledTimes(1);
    expect(state.closeQueues).not.toHaveBeenCalled();
    expect(state.closeRedis).not.toHaveBeenCalled();
    expect(state.client.$disconnect).not.toHaveBeenCalled();
  });

  it('closes the runtime, queues, redis and database exactly once', async () => {
    const handle = await startWorker({ role: 'imports' });

    const first = handle.shutdown('test');
    const second = handle.shutdown('second call');

    expect(second).toBe(first);
    await first;

    expect(state.runtime.close).toHaveBeenCalledTimes(1);
    expect(state.closeQueues).toHaveBeenCalledTimes(1);
    expect(state.closeRedis).toHaveBeenCalledTimes(1);
    expect(state.client.$disconnect).toHaveBeenCalledTimes(1);
    expect(state.logger.info).toHaveBeenCalledWith(
      { reason: 'test', role: 'imports' },
      'Worker shutdown started',
    );
    expect(state.logger.info).toHaveBeenCalledWith(
      { reason: 'test', role: 'imports' },
      'Worker shutdown completed',
    );
  });

  it('logs a shutdown failure without throwing', async () => {
    state.runtime.close.mockRejectedValueOnce(new Error('close failed'));
    const handle = await startWorker({ role: 'imports' });

    await expect(handle.shutdown('test')).resolves.toBeUndefined();

    expect(state.closeQueues).toHaveBeenCalledTimes(1);
    expect(state.closeRedis).toHaveBeenCalledTimes(1);
    expect(state.client.$disconnect).toHaveBeenCalledTimes(1);
    expect(state.logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ errorMessage: 'close failed', role: 'imports' }),
      'Worker shutdown failed',
    );
  });
});

describe('registerWorkerShutdownHandlers', () => {
  it('registers SIGTERM/SIGINT handlers and removes them after shutdown', async () => {
    const shutdown = vi.fn(async () => undefined);
    const handle = { runtime: state.runtime, shutdown };
    const sigtermBefore = process.listenerCount('SIGTERM');
    const sigintBefore = process.listenerCount('SIGINT');

    const cleanup = registerWorkerShutdownHandlers(handle as never);

    expect(process.listenerCount('SIGTERM')).toBe(sigtermBefore + 1);
    expect(process.listenerCount('SIGINT')).toBe(sigintBefore + 1);

    const added = process.listeners('SIGTERM').at(-1) as (() => void) | undefined;
    expect(added).toBeDefined();

    added?.();

    expect(shutdown).toHaveBeenCalledWith('signal:SIGTERM');

    await vi.waitFor(() => {
      expect(process.listenerCount('SIGTERM')).toBe(sigtermBefore);
      expect(process.listenerCount('SIGINT')).toBe(sigintBefore);
    });

    cleanup();
    cleanup();
    expect(process.listenerCount('SIGTERM')).toBe(sigtermBefore);
  });
});
