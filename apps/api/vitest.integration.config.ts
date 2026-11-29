import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import dotenv from 'dotenv';
import { configDefaults, defineConfig } from 'vitest/config';
import {
  assertSafeTestDatabaseUrl,
  DEFAULT_TEST_DATABASE_URL,
} from './test/integration/helpers/database.js';

dotenv.config({
  path: new URL('../../.env', import.meta.url),
  quiet: true,
});

const databaseUrl = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
assertSafeTestDatabaseUrl(databaseUrl, process.env);
const redisUrl = process.env.TEST_REDIS_URL;
// Keep private-storage writes out of the workspace: imports and exports tests
// would otherwise leave source files and reports under apps/api/.storage.
const storageRoot = mkdtempSync(join(tmpdir(), 'eventpulse-storage-test-'));

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
      TEST_DATABASE_URL: databaseUrl,
      DATABASE_POOL_SIZE: '5',
      STORAGE_ROOT: storageRoot,
      ...(redisUrl === undefined ? {} : { REDIS_URL: redisUrl }),
    },
    include: ['test/integration/**/*.test.ts'],
    exclude: [...configDefaults.exclude, '**/dist/**', '**/coverage/**'],
    fileParallelism: false,
    globalSetup: ['test/integration/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
