import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app.js';

describe('API security headers', () => {
  it('sets defensive headers and no-store caching on API responses', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows authorization for admin CORS preflight and rejects unknown origins', async () => {
    const allowed = await request(app)
      .options('/api/admin/pricing')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(allowed.status).toBe(204);
    expect(String(allowed.headers['access-control-allow-headers']).toLowerCase()).toContain(
      'authorization',
    );
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const denied = await request(app)
      .options('/api/admin/pricing')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');

    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows the Netlify frontend in production-style preflight and regular requests', async () => {
    const preflight = await request(app)
      .options('/api/reports')
      .set('Origin', 'https://tokenpilot1.netlify.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');

    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(
      'https://tokenpilot1.netlify.app',
    );
    expect(preflight.headers['access-control-allow-methods']).toContain('POST');
    expect(preflight.headers['access-control-allow-methods']).toContain('PUT');
    expect(preflight.headers['access-control-allow-methods']).toContain('PATCH');
    expect(preflight.headers['access-control-allow-methods']).toContain('DELETE');
    expect(String(preflight.headers['access-control-allow-headers']).toLowerCase()).toContain(
      'content-type',
    );
    expect(String(preflight.headers['access-control-allow-headers']).toLowerCase()).toContain(
      'authorization',
    );
    expect(preflight.headers['access-control-allow-credentials']).toBeUndefined();

    const health = await request(app)
      .get('/api/health')
      .set('Origin', 'https://tokenpilot1.netlify.app');
    expect(health.status).toBe(200);
    expect(health.headers['access-control-allow-origin']).toBe(
      'https://tokenpilot1.netlify.app',
    );
  });

  it('allows local dev on any localhost port and rejects localhost lookalikes', async () => {
    const local = await request(app)
      .options('/api/pricing')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET');
    expect(local.status).toBe(204);
    expect(local.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    const lookalike = await request(app)
      .options('/api/pricing')
      .set('Origin', 'http://localhost.evil.example')
      .set('Access-Control-Request-Method', 'GET');
    expect(lookalike.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('keeps JSON error envelopes free of stack traces', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(JSON.stringify(res.body)).not.toMatch(/stack|at\s+\w+\s+\(/i);
  });
});
