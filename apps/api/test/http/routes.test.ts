import pino from 'pino';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 3000,
    LOG_LEVEL: 'silent',
  },
}));

import { createApp } from '../../src/app.js';

function createTestApp() {
  return createApp({ logger: pino({ level: 'silent' }) });
}

describe('GET /health after route composition', () => {
  it('keeps the operational health endpoint outside /api/v1', async () => {
    const app = createTestApp();

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/^application\/json/);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('does not expose the health endpoint through the versioned router', async () => {
    const app = createTestApp();

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      status: 404,
      code: 'ROUTE_NOT_FOUND',
      instance: '/api/v1/health',
    });
  });
});
