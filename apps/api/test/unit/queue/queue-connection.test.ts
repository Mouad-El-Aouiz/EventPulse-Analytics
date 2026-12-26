import { describe, expect, it } from 'vitest';
import { connectionOptionsFromUrl } from '../../../src/shared/queue/queue-connection.js';

describe('BullMQ connection options', () => {
  it('parses a simple redis URL with BullMQ-safe defaults', () => {
    expect(connectionOptionsFromUrl('redis://localhost:6379')).toEqual({
      host: 'localhost',
      port: 6379,
      family: 0,
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
    });
  });

  it('keeps credentials, database index and TLS', () => {
    const options = connectionOptionsFromUrl('rediss://user:p%40ss@redis.example.com:6380/3');

    expect(options).toMatchObject({
      host: 'redis.example.com',
      port: 6380,
      username: 'user',
      password: 'p@ss',
      db: 3,
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it('defaults the port to 6379 and ignores database zero', () => {
    const options = connectionOptionsFromUrl('redis://cache.local/0');

    expect(options).toMatchObject({ host: 'cache.local', port: 6379 });
    expect(options).not.toHaveProperty('db');
  });

  it('refuses non-redis protocols', () => {
    expect(() => connectionOptionsFromUrl('http://localhost:6379')).toThrow(/redis/);
  });
});
