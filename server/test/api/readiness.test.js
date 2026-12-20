import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import app from '../../src/app.js';
import { createReadinessHandler } from '../../src/routes/health.js';

function buildApp(handler) {
  const testApp = express();
  testApp.get('/api/health/ready', handler);
  return testApp;
}

describe('readiness endpoint', () => {
  it('returns 200 when the database ping succeeds', async () => {
    const ping = vi.fn(async () => [{ 1: 1 }]);
    const res = await request(buildApp(createReadinessHandler({ ping }))).get(
      '/api/health/ready',
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ready',
      service: 'tokenpilot-api',
      database: 'ok',
    });
    expect(typeof res.body.latencyMs).toBe('number');
    expect(ping).toHaveBeenCalledTimes(1);
  });

  it('returns 503 without internal details when the ping fails', async () => {
    const handler = createReadinessHandler({
      ping: async () => {
        throw new Error('connection refused: secret host');
      },
    });
    const res = await request(buildApp(handler)).get('/api/health/ready');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: 'not_ready',
      service: 'tokenpilot-api',
      database: 'unavailable',
    });
    expect(JSON.stringify(res.body)).not.toContain('secret host');
  });

  it('returns 503 when the ping exceeds the timeout', async () => {
    const handler = createReadinessHandler({
      ping: () => new Promise(() => {}),
      timeoutMs: 10,
    });
    const res = await request(buildApp(handler)).get('/api/health/ready');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
  });
});

describe('API v1 alias', () => {
  it('serves the same liveness handler under /api/v1 and keeps legacy /api/health', async () => {
    const v1 = await request(app).get('/api/v1/health');
    const legacy = await request(app).get('/api/health');

    expect(v1.status).toBe(200);
    expect(v1.body.status).toBe('ok');
    expect(v1.body.service).toBe(legacy.body.service);
  });

  it('routes validation through /api/v1 with the shared error envelope', async () => {
    const res = await request(app).get('/api/v1/pricing/changes?limit=abc');

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('preserves the v1 prefix when unknown resources 404', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
