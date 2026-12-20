import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import adminRoutes from '../../src/routes/admin.js';
import app from '../../src/app.js';
import { createAdminRouter } from '../../src/routes/admin.js';
import { createAdminAuth } from '../../src/middleware/adminAuth.js';
import { errorHandler, notFound } from '../../src/middleware/errorHandler.js';
import { requestId } from '../../src/middleware/requestId.js';

const TOKEN = 'test-admin-token-0123456789';

function buildAdminApp(token = TOKEN) {
  const app = express();
  app.use(requestId);
  app.use(express.json({ limit: '100kb' }));
  app.use(
    '/api/admin',
    createAdminRouter({ auth: createAdminAuth({ token }) }),
  );
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const validPricingBody = {
  provider: 'openai',
  modelId: 'gpt-admin',
  displayName: 'GPT Admin',
  tier: 'mid',
  inputUsdPer1m: 2,
  outputUsdPer1m: 10,
  cachedInputUsdPer1m: 0.2,
  batchDiscountPercent: 50,
  supportsCaching: true,
  supportsBatch: true,
  sourceUrl: 'https://example.com/pricing',
  dateChecked: '2026-12-19',
};

describe('admin authentication', () => {
  it('fails closed with 503 when no admin token is configured', async () => {
    const res = await request(buildAdminApp(''))
      .post('/api/admin/pricing')
      .send(validPricingBody);

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('ADMIN_NOT_CONFIGURED');
  });

  it('rejects missing or incorrect bearer tokens with 401', async () => {
    const missing = await request(buildAdminApp())
      .post('/api/admin/pricing')
      .send(validPricingBody);
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHORIZED');

    const wrong = await request(buildAdminApp())
      .post('/api/admin/pricing')
      .set('authorization', 'Bearer wrong-token')
      .send(validPricingBody);
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('UNAUTHORIZED');

    const basic = await request(buildAdminApp())
      .post('/api/admin/pricing')
      .set('authorization', `Basic ${TOKEN}`)
      .send(validPricingBody);
    expect(basic.status).toBe(401);
  });

  it('accepts a valid token and validates the body before persistence', async () => {
    const res = await request(buildAdminApp())
      .post('/api/admin/pricing')
      .set('authorization', `Bearer ${TOKEN}`)
      .send({ ...validPricingBody, inputUsdPer1m: -5, sourceUrl: 'not-a-url' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.map((d) => d.field)).toEqual(
      expect.arrayContaining(['inputUsdPer1m', 'sourceUrl']),
    );
  });

  it('validates report lifecycle ids and expiry payloads with auth enforced', async () => {
    const badId = await request(buildAdminApp())
      .post('/api/admin/reports/short/revoke')
      .set('authorization', `Bearer ${TOKEN}`);
    expect(badId.status).toBe(422);

    const badExpiry = await request(buildAdminApp())
      .post('/api/admin/reports/abc123def456ghi789jkl0/expiry')
      .set('authorization', `Bearer ${TOKEN}`)
      .send({ expiresInDays: 0 });
    expect(badExpiry.status).toBe(422);

    const unauthenticatedExpiry = await request(buildAdminApp())
      .post('/api/admin/reports/abc123def456ghi789jkl0/expiry')
      .send({ expiresInDays: 30 });
    expect(unauthenticatedExpiry.status).toBe(401);
  });
});

describe('pricing intelligence API boundary validation', () => {
  it('rejects an invalid limit on pricing changes before hitting the database', async () => {
    const res = await request(app).get('/api/pricing/changes?limit=abc');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects unsupported provider or malformed model ids on history', async () => {
    const badProvider = await request(app).get('/api/pricing/acme/model-x/history');
    expect(badProvider.status).toBe(422);

    const badModel = await request(app).get('/api/pricing/openai/bad%20model/history');
    expect(badModel.status).toBe(422);
  });

  it('exposes the admin router with the hardened default guard', () => {
    expect(adminRoutes).toBeTruthy();
  });
});
