import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import { env } from '../../../src/config/env.js';
import { CUSTOM_BACKOFF_TYPE, QUEUE_NAMES } from '../../../src/shared/queue/queue-config.js';

interface MockWorker {
  name: string;
  handler: (job: Job) => Promise<void>;
  options: {
    connection: unknown;
    prefix: string;
    concurrency: number;
    settings: { backoffStrategy: (attemptsMade: number, type?: string) => number };
  };
  listeners: Map<string, (job: Job | undefined, error?: Error) => void>;
  closed: boolean;
  on(event: string, listener: (job: Job | undefined, error?: Error) => void): void;
  waitUntilReady(): Promise<void>;
  close(): Promise<void>;
}

const { workers, failure } = vi.hoisted(() => ({
  workers: [] as MockWorker[],
  failure: {
    throwOnWorkerName: undefined as string | undefined,
    rejectReadyOnWorkerName: undefined as string | undefined,
  },
}));

vi.mock('bullmq', () => {
  class Worker implements MockWorker {
    name: string;
    handler: (job: Job) => Promise<void>;
    options: MockWorker['options'];
    listeners = new Map<string, (job: Job | undefined, error?: Error) => void>();
    closed = false;

    constructor(
      name: string,
      handler: (job: Job) => Promise<void>,
      options: MockWorker['options'],
    ) {
      if (failure.throwOnWorkerName === name) {
        throw new Error(`Failed to initialize worker ${name}`);
      }

      this.name = name;
      this.handler = handler;
      this.options = options;
      workers.push(this);
    }

    on(event: string, listener: (job: Job | undefined, error?: Error) => void): void {
      this.listeners.set(event, listener);
    }

    async waitUntilReady(): Promise<void> {
      if (failure.rejectReadyOnWorkerName === this.name) {
        throw new Error(`Worker ${this.name} failed to become ready`);
      }
    }

    async close(): Promise<void> {
      this.closed = true;
    }
  }

  return { Worker };
});

const { createWorkerRuntime, queuesForRole } =
  await import('../../../src/worker/worker-runtime.js');

function fakeLogger(): Logger {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as Logger;
}

function fakeJob(overrides: Partial<Job> = {}): Job {
  return { name: 'import.process', id: 'job-1', processedOn: Date.now(), ...overrides } as Job;
}

const CONNECTION = { host: '127.0.0.1', port: 6379 } as const;

async function startRuntime(
  options: Omit<Parameters<typeof createWorkerRuntime>[0], 'connection'>,
) {
  return createWorkerRuntime({ ...options, connection: CONNECTION });
}

beforeEach(() => {
  workers.length = 0;
  failure.throwOnWorkerName = undefined;
  failure.rejectReadyOnWorkerName = undefined;
});

describe('queuesForRole', () => {
  it('maps each worker role to its documented queues', () => {
    expect(queuesForRole('imports')).toEqual([QUEUE_NAMES.imports]);
    expect(queuesForRole('exports')).toEqual([QUEUE_NAMES.exports]);
    expect(queuesForRole('maintenance')).toEqual([QUEUE_NAMES.maintenance]);
    expect(queuesForRole('invitations')).toEqual([QUEUE_NAMES.invitations]);

    expect(queuesForRole('all')).toEqual([
      QUEUE_NAMES.imports,
      QUEUE_NAMES.exports,
      QUEUE_NAMES.maintenance,
      QUEUE_NAMES.invitations,
    ]);
  });
});

describe('createWorkerRuntime', () => {
  it('creates one worker per queue with the configured concurrency and prefix', async () => {
    const runtime = await startRuntime({
      role: 'all',
      resolveProcessor: () => undefined,
      logger: fakeLogger(),
    });

    expect(runtime.role).toBe('all');
    expect(runtime.workers).toHaveLength(4);

    expect(workers.map((worker) => worker.name)).toEqual([
      QUEUE_NAMES.imports,
      QUEUE_NAMES.exports,
      QUEUE_NAMES.maintenance,
      QUEUE_NAMES.invitations,
    ]);

    expect(workers[0]?.options.concurrency).toBe(env.WORKER_IMPORTS_CONCURRENCY);
    expect(workers[1]?.options.concurrency).toBe(env.WORKER_EXPORTS_CONCURRENCY);
    expect(workers[2]?.options.concurrency).toBe(env.WORKER_MAINTENANCE_CONCURRENCY);
    expect(workers[3]?.options.concurrency).toBe(env.WORKER_INVITATIONS_CONCURRENCY);
    expect(workers[0]?.options.prefix).toBe(env.QUEUE_PREFIX);
  });

  it('passes a custom backoff strategy that only handles the EventPulse type', async () => {
    await startRuntime({
      role: 'imports',
      resolveProcessor: () => undefined,
      logger: fakeLogger(),
    });

    const strategy = workers[0]?.options.settings.backoffStrategy;

    expect(strategy?.(1, CUSTOM_BACKOFF_TYPE)).toBe(5_000);
    expect(strategy?.(2, CUSTOM_BACKOFF_TYPE)).toBe(30_000);
    expect(strategy?.(3, CUSTOM_BACKOFF_TYPE)).toBe(120_000);
    expect(strategy?.(4, CUSTOM_BACKOFF_TYPE)).toBe(120_000);
    expect(strategy?.(1, 'exponential')).toBe(-1);
  });

  it('runs the processor resolved for the job name', async () => {
    const processor = vi.fn(async () => undefined);
    await startRuntime({
      role: 'imports',
      resolveProcessor: () => processor,
      logger: fakeLogger(),
    });

    const job = fakeJob();
    await workers[0]?.handler(job);

    expect(processor).toHaveBeenCalledWith(job);
  });

  it('fails a job when no processor is registered', async () => {
    await startRuntime({
      role: 'imports',
      resolveProcessor: () => undefined,
      logger: fakeLogger(),
    });

    await expect(workers[0]!.handler(fakeJob())).rejects.toThrow(
      'No processor registered for job "import.process"',
    );
  });

  it('logs completed, failed and connection events without throwing', async () => {
    const logger = fakeLogger();
    await startRuntime({ role: 'imports', resolveProcessor: () => undefined, logger });

    const worker = workers[0];
    worker?.listeners.get('completed')?.(fakeJob());
    worker?.listeners.get('failed')?.(fakeJob(), new Error('boom'));
    worker?.listeners.get('failed')?.(undefined, new Error('lost'));
    worker?.listeners.get('error')?.(undefined, new Error('connection reset'));

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ queue: QUEUE_NAMES.imports, jobId: 'job-1' }),
      'Worker job completed',
    );
    expect(logger.error).toHaveBeenCalledTimes(3);
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ queue: QUEUE_NAMES.imports, errorMessage: 'boom' }),
      'Worker job failed',
    );
  });

  it('closes every worker', async () => {
    const runtime = await startRuntime({
      role: 'all',
      resolveProcessor: () => undefined,
      logger: fakeLogger(),
    });

    await runtime.close();

    expect(workers.every((worker) => worker.closed)).toBe(true);
  });

  it('closes all workers when one worker fails to become ready', async () => {
    failure.rejectReadyOnWorkerName = QUEUE_NAMES.exports;

    await expect(
      startRuntime({
        role: 'all',
        resolveProcessor: () => undefined,
        logger: fakeLogger(),
      }),
    ).rejects.toThrow(
      `Worker ${QUEUE_NAMES.exports} failed to become ready`,
    );

    expect(workers).toHaveLength(4);
    expect(workers.every((worker) => worker.closed)).toBe(true);
  });

  it('closes workers already created when a later worker fails to initialize', async () => {
    failure.throwOnWorkerName = QUEUE_NAMES.maintenance;

    await expect(
      startRuntime({
        role: 'all',
        resolveProcessor: () => undefined,
        logger: fakeLogger(),
      }),
    ).rejects.toThrow(
      `Failed to initialize worker ${QUEUE_NAMES.maintenance}`,
    );

    expect(workers).toHaveLength(2);
    expect(workers.every((worker) => worker.closed)).toBe(true);
  });

  it('refuses a role without queues', async () => {
    await expect(
      startRuntime({
        role: 'unknown' as never,
        resolveProcessor: () => undefined,
        logger: fakeLogger(),
      }),
    ).rejects.toThrow('Worker role "unknown" does not declare any queue');
  });

  it('creates only the invitations worker for the invitations role', async () => {
    const runtime = await startRuntime({
      role: 'invitations',
      resolveProcessor: () => undefined,
      logger: fakeLogger(),
    });

    expect(runtime.role).toBe('invitations');
    expect(runtime.workers).toHaveLength(1);
    expect(workers).toHaveLength(1);
    expect(workers[0]?.name).toBe(QUEUE_NAMES.invitations);
    expect(workers[0]?.options.concurrency).toBe(
      env.WORKER_INVITATIONS_CONCURRENCY,
    );
  });
});
