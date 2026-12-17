import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from 'pino';
import type { DatabaseLifecycle } from '../../src/database/prisma.js';
import type { ServerHandle, StartServerOptions } from '../../src/server.js';
import type { StartWorkerOptions, WorkerHandle } from '../../src/worker/worker.js';
import { startCombinedService } from '../../src/combined.js';

function createLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    fatal: vi.fn(),
  } as unknown as Logger;
}

function createServerHandle(shutdown: () => Promise<void>): ServerHandle {
  return {
    server: {} as ServerHandle['server'],
    port: 3000,
    shutdown,
  };
}

function createWorkerHandle(shutdown: () => Promise<void>): WorkerHandle {
  return {
    runtime: {
      role: 'all',
      workers: [{ name: 'imports' }, { name: 'exports' }, { name: 'maintenance' }],
      close: vi.fn(async () => undefined),
    } as unknown as WorkerHandle['runtime'],
    shutdown,
  };
}

function createDatabase(order: string[]): DatabaseLifecycle {
  return {
    connect: vi.fn(async () => {
      order.push('database-connect');
    }),
    disconnect: vi.fn(async () => {
      order.push('database-disconnect');
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('combined API and worker lifecycle', () => {
  it('owns shared resources once and shuts down workers, HTTP, queues, Redis and DB in order', async () => {
    const order: string[] = [];
    const database = createDatabase(order);
    const logger = createLogger();
    const server = createServerHandle(async () => {
      order.push('http-stop-and-audit-flush');
    });
    const worker = createWorkerHandle(async () => {
      order.push('worker-stop-and-drain');
    });
    const startHttp = vi.fn(async (options: StartServerOptions) => {
      expect(options.ownsSharedResources).toBe(false);
      order.push('http-start');
      return server;
    });
    const startWorkerProcess = vi.fn(async (options: StartWorkerOptions) => {
      expect(options.connectDatabase).toBe(false);
      expect(options.ownsSharedResources).toBe(false);
      order.push('worker-start');
      return worker;
    });
    const closeProducerQueues = vi.fn(async () => {
      order.push('queues-close');
    });
    const closeRedis = vi.fn(async () => {
      order.push('redis-close');
    });

    const handle = await startCombinedService({
      logger,
      database,
      startHttp,
      startWorkerProcess,
      closeProducerQueues,
      closeRedis,
    });

    expect(order).toEqual(['database-connect', 'worker-start', 'http-start']);

    const firstShutdown = handle.shutdown('test');
    const secondShutdown = handle.shutdown('duplicate');

    expect(secondShutdown).toBe(firstShutdown);
    await firstShutdown;

    expect(order).toEqual([
      'database-connect',
      'worker-start',
      'http-start',
      'worker-stop-and-drain',
      'http-stop-and-audit-flush',
      'queues-close',
      'redis-close',
      'database-disconnect',
    ]);
    expect(database.connect).toHaveBeenCalledTimes(1);
    expect(database.disconnect).toHaveBeenCalledTimes(1);
    expect(startHttp).toHaveBeenCalledTimes(1);
    expect(startWorkerProcess).toHaveBeenCalledTimes(1);
    expect(closeProducerQueues).toHaveBeenCalledTimes(1);
    expect(closeRedis).toHaveBeenCalledTimes(1);
  });

  it('cleans up a started worker and shared resources when HTTP startup fails', async () => {
    const order: string[] = [];
    const database = createDatabase(order);
    const worker = createWorkerHandle(async () => {
      order.push('worker-stop-and-drain');
    });
    const failure = new Error('HTTP startup failed');

    await expect(
      startCombinedService({
        logger: createLogger(),
        database,
        startWorkerProcess: async () => {
          order.push('worker-start');
          return worker;
        },
        startHttp: async () => {
          order.push('http-start');
          throw failure;
        },
        closeProducerQueues: async () => {
          order.push('queues-close');
        },
        closeRedis: async () => {
          order.push('redis-close');
        },
      }),
    ).rejects.toBe(failure);

    expect(order).toEqual([
      'database-connect',
      'worker-start',
      'http-start',
      'worker-stop-and-drain',
      'queues-close',
      'redis-close',
      'database-disconnect',
    ]);
    expect(database.disconnect).toHaveBeenCalledTimes(1);
  });

  it('does not start components or disconnect the DB when its connection fails', async () => {
    const order: string[] = [];
    const database = createDatabase(order);
    vi.mocked(database.connect).mockRejectedValueOnce(new Error('database unavailable'));
    const startHttp = vi.fn();
    const startWorkerProcess = vi.fn();

    await expect(
      startCombinedService({
        logger: createLogger(),
        database,
        startHttp,
        startWorkerProcess,
        closeProducerQueues: async () => undefined,
        closeRedis: async () => undefined,
      }),
    ).rejects.toThrow('database unavailable');

    expect(startHttp).not.toHaveBeenCalled();
    expect(startWorkerProcess).not.toHaveBeenCalled();
    expect(database.disconnect).not.toHaveBeenCalled();
  });
});
