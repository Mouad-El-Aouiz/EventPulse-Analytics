import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  LocalPrivateStorage,
  StorageObjectNotFoundError,
  assertSafeStorageKey,
} from '../../../src/shared/storage/private-storage.js';

describe('private storage', () => {
  let root: string;
  let storage: LocalPrivateStorage;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'eventpulse-storage-'));
    storage = new LocalPrivateStorage(root);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it.each(['', '/absolute', '../escape', 'a/../b', 'a\\b', 'a b', 'a'.repeat(513), '.hidden'])(
    'rejects unsafe key %j',
    (key) => {
      expect(() => assertSafeStorageKey(key)).toThrow();
    },
  );

  it('stores, reads and deletes an object', async () => {
    await storage.put('imports/org/id/source', Buffer.from('a;b\r\n1;2'));

    expect(await storage.exists('imports/org/id/source')).toBe(true);
    expect(await storage.size('imports/org/id/source')).toBe(8);
    expect((await storage.getBuffer('imports/org/id/source')).toString('utf8')).toBe('a;b\r\n1;2');

    await storage.delete('imports/org/id/source');
    expect(await storage.exists('imports/org/id/source')).toBe(false);
  });

  it('makes deletion idempotent', async () => {
    await expect(storage.delete('missing/object')).resolves.toBeUndefined();
  });

  it('reports missing objects with a typed error', async () => {
    await expect(storage.getBuffer('missing/object')).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
  });
});
