import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import type { Logger } from 'pino';
import { env } from '../config/env.js';
import { errorLogFields } from '../errors/error-logging.js';
import {
  CUSTOM_BACKOFF_TYPE,
  QUEUE_NAMES,
  backoffDelayForAttempt,
  type QueueName,
} from '../shared/queue/queue-config.js';
import { queueConnectionOptions } from '../shared/queue/queue-connection.js';
import type { JobProcessor } from './processors.js';

export type WorkerRole = 'imports' | 'exports' | 'maintenance' | 'all';

const ROLE_QUEUES: Record<WorkerRole, readonly QueueName[]> = {
  imports: [QUEUE_NAMES.imports],
  exports: [QUEUE_NAMES.exports],
  maintenance: [QUEUE_NAMES.maintenance],
  all: [QUEUE_NAMES.imports, QUEUE_NAMES.exports, QUEUE_NAMES.maintenance],
};

const WORKER_STARTUP_TIMEOUT_MS = 15_000;

export function queuesForRole(role: WorkerRole): readonly QueueName[] {
  return ROLE_QUEUES[role] ?? [];
}

function concurrencyFor(queueName: QueueName): number {
  switch (queueName) {
    case QUEUE_NAMES.imports:
      return env.WORKER_IMPORTS_CONCURRENCY;
    case QUEUE_NAMES.exports:
      return env.WORKER_EXPORTS_CONCURRENCY;
    case QUEUE_NAMES.maintenance:
      return env.WORKER_MAINTENANCE_CONCURRENCY;
  }
}

export interface WorkerRuntimeOptions {
  role: WorkerRole;
  resolveProcessor: (job: Job) => JobProcessor | undefined;
  logger: Logger;
  connection?: ConnectionOptions;
}

export interface WorkerRuntime {
  role: WorkerRole;
  workers: readonly Worker[];
  close(): Promise<void>;
}

export async function createWorkerRuntime(
  options: WorkerRuntimeOptions,
): Promise<WorkerRuntime> {
  const connection = options.connection ?? queueConnectionOptions();
  const queueNames = ROLE_QUEUES[options.role] ?? [];

  if (queueNames.length === 0) {
    throw new Error(`Worker role "${options.role}" does not declare any queue`);
  }

  const workers: Worker[] = [];

  try {
    for (const queueName of queueNames) {
      const worker = new Worker(
        queueName,
        async (job: Job): Promise<void> => {
          const processor = options.resolveProcessor(job);

          if (processor === undefined) {
            throw new Error(`No processor registered for job "${job.name}"`);
          }

          await processor(job);
        },
        {
          connection,
          prefix: env.QUEUE_PREFIX,
          concurrency: concurrencyFor(queueName),
          settings: {
            backoffStrategy: (attemptsMade: number, type?: string): number =>
              type === CUSTOM_BACKOFF_TYPE ? backoffDelayForAttempt(attemptsMade) : -1,
          },
        },
      );

      workers.push(worker);

      // Temporary Redis connection diagnostics.
      const backend = worker.getBackend();
      const redisConnection = backend.connection;

      const redisClient = (
        redisConnection as unknown as {
          _client?: {
            status?: string;
            options?: {
              host?: string;
              port?: number;
              tls?: unknown;
            };
            on: (
              event: string,
              listener: (...args: unknown[]) => void,
            ) => void;
          };
        }
      )._client;

      console.error('[REDIS DIAG] Worker connection created:', {
        queue: queueName,
        bullmqStatus: redisConnection.status,
        redisStatus: redisClient?.status,
        host: redisClient?.options?.host,
        port: redisClient?.options?.port,
        tls: redisClient?.options?.tls !== undefined,
      });

      for (const event of [
        'connect',
        'ready',
        'close',
        'reconnecting',
        'end',
        'error',
      ]) {
        redisClient?.on(event, (...args: unknown[]) => {
          const error = args[0];

          const stream = (
            redisClient as unknown as {
              stream?: {
                destroyed?: boolean;
                authorized?: boolean;
                authorizationError?: Error | string | null;
                remoteAddress?: string;
                remotePort?: number;
                encrypted?: boolean;
              };
            }
          ).stream;

          console.error(`[REDIS DIAG] ${queueName} ${event}:`, {
            status: redisClient.status,
            error:
              error instanceof Error
                ? {
                  name: error.name,
                  message: error.message,
                  code: (error as NodeJS.ErrnoException).code,
                }
                : error === undefined
                  ? undefined
                  : String(error),
            socket: {
              destroyed: stream?.destroyed,
              authorized: stream?.authorized,
              authorizationError: stream?.authorizationError,
              remoteAddress: stream?.remoteAddress,
              remotePort: stream?.remotePort,
              encrypted: stream?.encrypted,
            },
          });
        });
      }


      worker.on('completed', (job: Job, result: unknown) => {
        options.logger.info(
          {
            queue: queueName,
            jobId: job.id,
            jobName: job.name,
            durationMs: durationOf(job),
            result,
          },
          'Worker job completed',
        );
      });

      worker.on('failed', (job: Job | undefined, error: Error) => {
        options.logger.error(
          {
            ...errorLogFields(error),
            queue: queueName,
            jobId: job?.id,
            jobName: job?.name,
            attemptsMade: job?.attemptsMade,
            durationMs: job === undefined ? undefined : durationOf(job),
          },
          'Worker job failed',
        );
      });

      worker.on('error', (error: Error) => {
        console.error(`[REDIS] BullMQ worker error (${queueName}):`, error);

        options.logger.error(
          { ...errorLogFields(error), queue: queueName },
          'Worker connection error',
        );
      });
    }

    let startupTimeout: ReturnType<typeof setTimeout> | undefined;

    try {
      console.error('[REDIS] Waiting for BullMQ workers readiness...');
      await Promise.race([
        Promise.all(workers.map((worker) => worker.waitUntilReady())),
        new Promise<never>((_, reject) => {
          startupTimeout = setTimeout(() => {
            reject(
              new Error(
                `Workers did not become ready within ${WORKER_STARTUP_TIMEOUT_MS}ms`,
              ),
            );
          }, WORKER_STARTUP_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (startupTimeout !== undefined) {
        clearTimeout(startupTimeout);
      }
    }

  } catch (error) {
    console.error('[REDIS] Worker runtime initialization failed:', error);

    await Promise.all(
      workers.map(async (worker) => {
        try {
          console.error(`[REDIS] Closing worker: ${worker.name}`);
          await worker.close();
          console.error(`[REDIS] Worker closed: ${worker.name}`);
        } catch (cleanupError) {
          options.logger.error(
            errorLogFields(cleanupError),
            'Partial worker runtime cleanup failed',
          );
        }
      }),
    );
    throw error;
  }

  return {
    role: options.role,
    workers,
    async close(): Promise<void> {
      // close() waits for in-flight jobs to settle, so a shutdown cannot cut a
      // transaction mid-import. BullMQ re-delivers interrupted jobs on restart.
      await Promise.all(workers.map((worker) => worker.close()));
    },
  };
}

function durationOf(job: Job): number | undefined {
  const processedOn = job.processedOn;

  if (processedOn === undefined) {
    return undefined;
  }

  return Date.now() - processedOn;
}
