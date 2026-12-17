import type { ConnectionOptions } from 'bullmq';
import { env } from '../../config/env.js';

// BullMQ requires maxRetriesPerRequest=null; the rate-limit client keeps its own
// short retry budget. Sharing a single ioredis instance would leak BullMQ's
// blocking commands into request handling, so the queue layer parses the URL
// itself and lets BullMQ own its connections.
export function connectionOptionsFromUrl(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);

  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new Error('REDIS_URL must use the redis:// or rediss:// protocol');
  }

  const db = url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0;

  return {
    family: 0,
    host: url.hostname,
    port: url.port.length > 0 ? Number(url.port) : 6379,
    ...(url.username.length > 0 ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password.length > 0 ? { password: decodeURIComponent(url.password) } : {}),
    ...(Number.isInteger(db) && db > 0 ? { db } : {}),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
  };
}

export function queueConnectionOptions(): ConnectionOptions {
  if (env.REDIS_URL === undefined) {
    throw new Error('REDIS_URL is not configured; BullMQ queues require Redis');
  }

  return connectionOptionsFromUrl(env.REDIS_URL);
}

export function isQueueConfigured(): boolean {
  return env.REDIS_URL !== undefined;
}
