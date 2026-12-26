import { Queue } from 'bullmq';
import { env } from '../../config/env.js';
import { QUEUE_NAMES, type QueueName } from './queue-config.js';
import { queueConnectionOptions } from './queue-connection.js';

type QueueRegistry = Partial<Record<QueueName, Queue>>;

const registry: QueueRegistry = {};

export function getQueue(name: QueueName): Queue {
  const existing = registry[name];

  if (existing !== undefined) {
    return existing;
  }

  const queue = new Queue(name, {
    connection: queueConnectionOptions(),
    prefix: env.QUEUE_PREFIX,
    defaultJobOptions: {
      removeOnComplete: { count: 1_000 },
      removeOnFail: { age: 7 * 24 * 60 * 60 },
    },
  });

  registry[name] = queue;
  return queue;
}

export const getImportsQueue = (): Queue => getQueue(QUEUE_NAMES.imports);
export const getExportsQueue = (): Queue => getQueue(QUEUE_NAMES.exports);
export const getMaintenanceQueue = (): Queue => getQueue(QUEUE_NAMES.maintenance);
export const getInvitationsQueue = (): Queue => getQueue(QUEUE_NAMES.invitations);

export async function closeQueues(): Promise<void> {
  const queues = Object.values(registry);

  for (const queue of queues) {
    if (queue !== undefined) {
      await queue.close();
    }
  }

  for (const name of Object.keys(registry) as QueueName[]) {
    delete registry[name];
  }
}
