import { pathToFileURL } from 'node:url';
import type { Logger } from 'pino';
import { env } from '../config/env.js';
import { logger as defaultLogger } from '../config/logger.js';
import { getPrismaClient } from '../database/prisma.js';
import { errorLogFields } from '../errors/error-logging.js';
import { closeQueues, getMaintenanceQueue } from '../shared/queue/queues.js';
import { closeSharedRedis } from '../shared/redis/redis-connection.js';
import { ensureMaintenanceSchedules } from './maintenance-scheduler.js';
import { getJobProcessor, hasJobProcessor } from './processors.js';
import { registerDefaultProcessors } from './register-processors.js';
import { createWorkerRuntime, type WorkerRole, type WorkerRuntime } from './worker-runtime.js';

const WORKER_STARTED_MESSAGE = 'Worker started';
const WORKER_START_FAILED_MESSAGE = 'Worker failed to start';
const WORKER_SHUTDOWN_STARTED_MESSAGE = 'Worker shutdown started';
const WORKER_SHUTDOWN_COMPLETED_MESSAGE = 'Worker shutdown completed';
const WORKER_SHUTDOWN_FAILED_MESSAGE = 'Worker shutdown failed';
const DEFAULT_SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

export interface WorkerHandle {
  readonly runtime: WorkerRuntime;
  shutdown(reason?: string): Promise<void>;
}

export interface StartWorkerOptions {
  role?: WorkerRole;
  logger?: Logger;
  connectDatabase?: boolean;
}

export async function startWorker(options: StartWorkerOptions = {}): Promise<WorkerHandle> {
  const logger = options.logger ?? defaultLogger;
  const role = options.role ?? env.WORKER_ROLE;
  const client = getPrismaClient();

  if (options.connectDatabase !== false) {
    await client.$connect();
  }

  registerDefaultProcessors(client);

  const runtime = createWorkerRuntime({
    role,
    logger,
    resolveProcessor: (job) => (hasJobProcessor(job.name) ? getJobProcessor(job.name) : undefined),
  });

  let shutdownPromise: Promise<void> | undefined;

  const handle: WorkerHandle = {
    runtime,
    shutdown(reason = 'manual'): Promise<void> {
      shutdownPromise ??= (async () => {
        logger.info({ reason, role }, WORKER_SHUTDOWN_STARTED_MESSAGE);

        try {
          await runtime.close();
          await closeQueues();
          await closeSharedRedis();
          await client.$disconnect();
          logger.info({ reason, role }, WORKER_SHUTDOWN_COMPLETED_MESSAGE);
        } catch (error) {
          logger.error({ ...errorLogFields(error), role }, WORKER_SHUTDOWN_FAILED_MESSAGE);
        }
      })();

      return shutdownPromise;
    },
  };

  if (role === 'maintenance' || role === 'all') {
    await ensureMaintenanceSchedules(getMaintenanceQueue(), logger, {
      importFileRetentionEnabled: env.IMPORT_FILE_RETENTION_DAYS !== undefined,
    });
  }

  logger.info(
    {
      role,
      queues: runtime.workers.map((worker) => worker.name),
      queuePrefix: env.QUEUE_PREFIX,
    },
    WORKER_STARTED_MESSAGE,
  );

  return handle;
}

export function registerWorkerShutdownHandlers(handle: WorkerHandle): () => void {
  const handlers = new Map<NodeJS.Signals, () => void>();
  let cleanedUp = false;

  const cleanup = (): void => {
    if (cleanedUp) {
      return;
    }

    cleanedUp = true;

    for (const [signal, handler] of handlers) {
      process.off(signal, handler);
    }

    handlers.clear();
  };

  for (const signal of DEFAULT_SHUTDOWN_SIGNALS) {
    const handler = (): void => {
      void handle.shutdown(`signal:${signal}`).finally(cleanup);
    };

    handlers.set(signal, handler);
    process.on(signal, handler);
  }

  return cleanup;
}

export async function main(): Promise<void> {
  let handle: WorkerHandle;

  try {
    handle = await startWorker();
  } catch (error) {
    defaultLogger.fatal(errorLogFields(error), WORKER_START_FAILED_MESSAGE);
    process.exitCode = 1;
    return;
  }

  registerWorkerShutdownHandlers(handle);
}

const entrypoint = process.argv[1];

if (entrypoint !== undefined && import.meta.url === pathToFileURL(entrypoint).href) {
  void main();
}
