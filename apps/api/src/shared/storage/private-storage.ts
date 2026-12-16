import { createReadStream, createWriteStream, type ReadStream } from 'node:fs';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, normalize, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { env } from '../../config/env.js';

export interface PrivateStorage {
  put(key: string, data: Buffer | Readable): Promise<void>;
  getStream(key: string): Promise<ReadStream>;
  getBuffer(key: string): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  size(key: string): Promise<number>;
}

export class StorageObjectNotFoundError extends Error {
  constructor(readonly storageKey: string) {
    super('Storage object not found');
    this.name = 'StorageObjectNotFoundError';
  }
}

const SAFE_KEY = /^[A-Za-z0-9][A-Za-z0-9/_.-]*$/;

export function assertSafeStorageKey(key: string): void {
  if (
    key.length === 0 ||
    key.length > 512 ||
    !SAFE_KEY.test(key) ||
    key.includes('..') ||
    key.startsWith('/') ||
    key.includes('\\')
  ) {
    throw new Error('Invalid storage key');
  }
}

function resolveRoot(root: string): string {
  return isAbsolute(root) ? normalize(root) : resolve(process.cwd(), root);
}

// Filesystem adapter behind a private-storage port so the local driver can be
// replaced by an S3-compatible provider without touching call sites.
export class LocalPrivateStorage implements PrivateStorage {
  private readonly root: string;

  constructor(root: string = env.STORAGE_ROOT) {
    this.root = resolveRoot(root);
  }

  private resolvePath(key: string): string {
    assertSafeStorageKey(key);
    const path = join(this.root, key);

    if (path !== this.root && !path.startsWith(`${this.root}${sep}`)) {
      throw new Error('Storage key escapes the storage root');
    }

    return path;
  }

  async put(key: string, data: Buffer | Readable): Promise<void> {
    const target = this.resolvePath(key);
    await mkdir(dirname(target), { recursive: true });

    const temporary = `${target}.${randomUUID()}.tmp`;

    try {
      if (Buffer.isBuffer(data)) {
        await writeFile(temporary, data, { mode: 0o600 });
      } else {
        await pipeline(data, createWriteStream(temporary, { mode: 0o600 }));
      }

      await rename(temporary, target);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }

  async getStream(key: string): Promise<ReadStream> {
    const target = this.resolvePath(key);

    if (!(await this.exists(key))) {
      throw new StorageObjectNotFoundError(key);
    }

    return createReadStream(target);
  }

  async getBuffer(key: string): Promise<Buffer> {
    const stream = await this.getStream(key);
    const chunks: Buffer[] = [];

    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
    }

    return Buffer.concat(chunks);
  }

  async exists(key: string): Promise<boolean> {
    const target = this.resolvePath(key);

    try {
      await stat(target);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return false;
      }

      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    // Deleting an already-absent object is not an error: purge jobs are
    // idempotent by contract.
    await rm(this.resolvePath(key), { force: true });
  }

  async size(key: string): Promise<number> {
    const stats = await stat(this.resolvePath(key));
    return stats.size;
  }
}

let defaultStorage: PrivateStorage | undefined;

export function getPrivateStorage(): PrivateStorage {
  defaultStorage ??= new LocalPrivateStorage();
  return defaultStorage;
}
