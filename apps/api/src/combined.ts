import { pathToFileURL } from 'node:url';
import type { Logger } from 'pino';
import { logger as defaultLogger } from './config/logger.js';
import { createPrismaDatabase, type DatabaseLifecycle } from './database/prisma.js';
import { errorLogFields } from './errors/error-logging.js';
import { closeQueues } from './shared/queue/queues.js';
import { closeSharedRedis } from './shared/redis/redis-connection.js';
import {
  startServer,
  type ServerHandle,
  type SignalTarget,
  type StartServerOptions,
} from './server.js';
import { startWorker, type StartWorkerOptions, type WorkerHandle } from './worker/worker.js';

const DEFAULT_SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;
const SERVICE_STARTED_MESSAGE = 'Combined API and worker service started';
const SERVICE_SHUTDOWN_STARTED_MESSAGE = 'Combined service shutdown started';
const SERVICE_SHUTDOWN_COMPLETED_MESSAGE = 'Combined service shutdown completed';
const SERVICE_SHUTDOWN_FAILED_MESSAGE = 'Combined service shutdown step failed';
const SERVICE_START_FAILED_MESSAGE = 'Combined API and worker service failed to start';
const DATABASE_DISCONNECT_FAILED_MESSAGE = 'Combined service database disconnect failed';

export interface CombinedServiceHandle {
  readonly server: ServerHandle;
  readonly worker: WorkerHandle;
  shutdown(reason?: string): Promise<void>;
}

export interface StartCombinedServiceOptions {
  logger?: Logger;
  database?: DatabaseLifecycle;
  startHttp?: (options: StartServerOptions) => Promise<ServerHandle>;
  startWorkerProcess?: (options: StartWorkerOptions) => Promise<WorkerHandle>;
  closeProducerQueues?: () => Promise<void>;
  closeRedis?: () => Promise<void>;
}

export interface RegisterCombinedShutdownHandlersOptions {
  logger?: Logger;
  signals?: readonly NodeJS.Signals[];
  signalTarget?: SignalTarget;
}

async function runShutdownStep(
  step: () => Promise<void>,
  logger: Logger,
  message = SERVICE_SHUTDOWN_FAILED_MESSAGE,
): Promise<boolean> {
  try {
    await step();
    return true;
  } catch (error) {
    logger.error(errorLogFields(error), message);
    return false;
  }
}

export async function startCombinedService(
  options: StartCombinedServiceOptions = {},
): Promise<CombinedServiceHandle> {
  const logger = options.logger ?? defaultLogger;
  const database = options.database ?? createPrismaDatabase();
  const startHttp = options.startHttp ?? startServer;
  const startWorkerProcess = options.startWorkerProcess ?? startWorker;
  const closeProducerQueues = options.closeProducerQueues ?? closeQueues;
  const closeRedis = options.closeRedis ?? closeSharedRedis;

  let databaseConnected = false;
  let serverHandle: ServerHandle | undefined;
  let workerHandle: WorkerHandle | undefined;
  let shutdownPromise: Promise<void> | undefined;

  const shutdown = (reason: string): Promise<void> => {
    shutdownPromise ??= (async () => {
      logger.info({ reason }, SERVICE_SHUTDOWN_STARTED_MESSAGE);
      let succeeded = true;

      // Stop consumers first. BullMQ Worker.close() waits for active jobs to settle.
      const activeWorker = workerHandle;
      if (activeWorker !== undefined) {
        succeeded =
          (await runShutdownStep(() => activeWorker.shutdown(reason), logger)) && succeeded;
      }

      // Stop accepting HTTP requests and flush pending authentication audit writes
      // while the shared Prisma connection is still available.
      const activeServer = serverHandle;
      if (activeServer !== undefined) {
        succeeded =
          (await runShutdownStep(() => activeServer.shutdown(reason), logger)) && succeeded;
      }

      succeeded =
        (await runShutdownStep(
          closeProducerQueues,
          logger,
          'BullMQ producer queue shutdown failed',
        )) && succeeded;
      succeeded = (await runShutdownStep(closeRedis, logger, 'Redis shutdown failed')) && succeeded;

      if (databaseConnected) {
        succeeded =
          (await runShutdownStep(
            () => database.disconnect(),
            logger,
            DATABASE_DISCONNECT_FAILED_MESSAGE,
          )) && succeeded;
        databaseConnected = false;
      }

      if (succeeded) {
        logger.info({ reason }, SERVICE_SHUTDOWN_COMPLETED_MESSAGE);
      }
    })();

    return shutdownPromise;
  };

  try {
    console.error('[BOOT] Connecting to database...');
    await database.connect();
    databaseConnected = true;
    console.error('[BOOT] Database connected.');

    console.error('[BOOT] Starting BullMQ workers...');
    const startedWorker = await startWorkerProcess({
      logger,
      connectDatabase: false,
      ownsSharedResources: false,
    });
    workerHandle = startedWorker;
    console.error(
      '[BOOT] BullMQ workers ready:',
      startedWorker.runtime.workers.map((worker) => worker.name),
    );

    console.error('[BOOT] Starting HTTP server...');
    const startedServer = await startHttp({ logger, ownsSharedResources: false });
    serverHandle = startedServer;
    console.error('[BOOT] HTTP server started on port:', startedServer.port);
  } catch (error) {
    console.error('[BOOT] Combined startup failed:', error);
    await shutdown('startup-failed');
    logger.fatal(errorLogFields(error), SERVICE_START_FAILED_MESSAGE);
    throw error;
  }

  const activeServer = serverHandle;
  const activeWorker = workerHandle;

  if (activeServer === undefined || activeWorker === undefined) {
    throw new Error('Combined service startup did not initialize both components');
  }

  logger.info(
    {
      port: activeServer.port,
      queues: activeWorker.runtime.workers.map((worker) => worker.name),
    },
    SERVICE_STARTED_MESSAGE,
  );

  return {
    server: activeServer,
    worker: activeWorker,
    shutdown(reason = 'manual'): Promise<void> {
      return shutdown(reason);
    },
  };
}

export function registerCombinedShutdownHandlers(
  handle: CombinedServiceHandle,
  options: RegisterCombinedShutdownHandlersOptions = {},
): () => void {
  const logger = options.logger ?? defaultLogger;
  const signals = options.signals ?? DEFAULT_SHUTDOWN_SIGNALS;
  const signalTarget = options.signalTarget ?? process;
  const handlers = new Map<NodeJS.Signals, () => void>();
  let cleanedUp = false;

  const cleanup = (): void => {
    if (cleanedUp) {
      return;
    }

    cleanedUp = true;

    for (const [signal, handler] of handlers) {
      signalTarget.off(signal, handler);
    }

    handlers.clear();
  };

  for (const signal of signals) {
    const handler = (): void => {
      logger.info({ signal }, 'Combined service shutdown signal received');
      void handle
        .shutdown(`signal:${signal}`)
        .catch((error: unknown) => {
          logger.error({ ...errorLogFields(error), signal }, SERVICE_SHUTDOWN_FAILED_MESSAGE);
        })
        .finally(cleanup);
    };

    handlers.set(signal, handler);
    signalTarget.on(signal, handler);
  }

  return cleanup;
}

export async function main(): Promise<void> {
  let handle: CombinedServiceHandle;

  try {
    handle = await startCombinedService();
  } catch (error) {
    console.error('[BOOT] Fatal startup error:', error);
    process.exitCode = 1;
    return;
  }

  registerCombinedShutdownHandlers(handle);
}

const entrypoint = process.argv[1];

if (entrypoint !== undefined && import.meta.url === pathToFileURL(entrypoint).href) {
  void main();
}
