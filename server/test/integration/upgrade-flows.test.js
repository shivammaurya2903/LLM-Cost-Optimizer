import { randomUUID } from 'node:crypto';

import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { errorHandler, notFound } from '../../src/middleware/errorHandler.js';
import { requestId } from '../../src/middleware/requestId.js';
import { createAdminAuth } from '../../src/middleware/adminAuth.js';
import { createAdminRouter } from '../../src/routes/admin.js';

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeIfDb = hasTestDb ? describe : describe.skip;

const ADMIN_TOKEN = 'integration-admin-token-0123456789';
const createdPublicIds = [];
const createdPriceModels = [];

/** @param {number} offsetDays @returns {string} UTC date YYYY-MM-DD */
function isoDay(offsetDays = 0) {
  const now = new Date();
  const utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(utc + offsetDays * 86_400_000).toISOString().slice(0, 10);
}
const YESTERDAY = isoDay(-1);
const TODAY = isoDay(0);

const modelLine = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 20_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 250,
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.3,
  batchEligibleShare: 0.2,
};

function buildAdminApp() {
  const adminApp = express();
  adminApp.use(requestId);
  adminApp.use(express.json({ limit: '100kb' }));
  adminApp.use(
    '/api/admin',
    createAdminRouter({ auth: createAdminAuth({ token: ADMIN_TOKEN }) }),
  );
  adminApp.use(notFound);
  adminApp.use(errorHandler);
  return adminApp;
}

describeIfDb('upgrade flows persistence (PostgreSQL integration)', () => {
  const adminApp = buildAdminApp();

  beforeAll(async () => {
    const count = await prisma.priceVersion.count({ where: { isActive: true } });
    if (count === 0) {
      throw new Error(
        'No active price versions. Apply migrations and seed the test database (TEST_DATABASE_URL) before integration tests.',
      );
    }
  });

  afterAll(async () => {
    if (createdPublicIds.length > 0) {
      await prisma.report.deleteMany({ where: { publicId: { in: createdPublicIds } } });
    }
    for (const model of createdPriceModels) {
      await prisma.priceVersion.deleteMany({
        where: { provider: model.provider, modelId: model.modelId },
      });
      await prisma.modelTier.deleteMany({
        where: { provider: model.provider, modelId: model.modelId },
      });
    }
    await prisma.$disconnect();
  });

  it('persists configurable scenario options and enforces report lifecycle at origin', async () => {
    const create = await request(app)
      .post('/api/reports')
      .send({
        intakeSource: 'manual',
        workloadLines: [modelLine],
        meterlineDiscountPercent: 15,
        disabledLevers: ['batch'],
        expiresInDays: 5,
      });

    expect(create.status).toBe(201);
    createdPublicIds.push(create.body.publicId);
    expect(create.body.report.meterlineDiscountPercent).toBe(15);
    expect(create.body.report.calculation).toMatchObject({
      engineVersion: 'cost-engine-2',
      meterlineDiscountPercent: 15,
      disabledLevers: ['batch'],
    });
    expect(create.body.report.levers.batch).toBe(0);
    expect(create.body.report.expiresAt).toBeTruthy();
    expect(create.body.report.revokedAt).toBeUndefined();

    const stored = await prisma.report.findUnique({
      where: { publicId: create.body.publicId },
    });
    expect(stored.meterlineDiscountPercent.toString()).toBe('15');
    expect(stored.expiresAt).toBeInstanceOf(Date);
    expect(stored.revokedAt).toBeNull();
    expect(/** @type {any} */ (stored.resultsSnapshot).disabledLevers).toEqual(['batch']);


    const badOption = await request(app)
      .post('/api/reports')
      .send({
        intakeSource: 'manual',
        workloadLines: [modelLine],
        meterlineDiscountPercent: 150,
      });
    expect(badOption.status).toBe(422);

    const revoke = await request(adminApp)
      .post(`/api/admin/reports/${create.body.publicId}/revoke`)
      .set('authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(revoke.status).toBe(200);
    expect(revoke.body.report.revokedAt).toBeTruthy();

    const revokedRead = await request(app).get(`/api/reports/${create.body.publicId}`);
    expect(revokedRead.status).toBe(410);
    expect(revokedRead.body.error.code).toBe('REPORT_UNAVAILABLE');

    const revokedPage = await request(app).get(`/r/${create.body.publicId}`);
    expect(revokedPage.status).toBe(410);
    expect(revokedPage.text).toMatch(/no longer available/i);

    const revokedOg = await request(app).get(`/api/reports/${create.body.publicId}/og.png`);
    expect(revokedOg.status).toBe(410);

    const restore = await request(adminApp)
      .post(`/api/admin/reports/${create.body.publicId}/restore`)
      .set('authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(restore.status).toBe(200);

    const restoredRead = await request(app).get(`/api/reports/${create.body.publicId}`);
    expect(restoredRead.status).toBe(200);

    const expiry = await request(adminApp)
      .post(`/api/admin/reports/${create.body.publicId}/expiry`)
      .set('authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({ expiresInDays: 10 });
    expect(expiry.status).toBe(200);
    expect(expiry.body.report.expiresAt).toBeTruthy();

    const unauthorised = await request(adminApp)
      .post(`/api/admin/reports/${create.body.publicId}/revoke`);
    expect(unauthorised.status).toBe(401);
  });

  it('records versioned admin price updates transactionally; history and diffs are readable', async () => {
    const modelId = `integration-price-${randomUUID().slice(0, 8)}`;
    createdPriceModels.push({ provider: 'together', modelId });

    const first = await request(adminApp)
      .post('/api/admin/pricing')
      .set('authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({
        provider: 'together',
        modelId,
        displayName: 'Integration Price Model',
        tier: 'mid',
        inputUsdPer1m: 1,
        outputUsdPer1m: 4,
        cachedInputUsdPer1m: 0.1,
        batchDiscountPercent: 0,
        supportsCaching: true,
        supportsBatch: false,
        sourceUrl: 'https://example.com/pricing',
        dateChecked: YESTERDAY,
      });
    expect(first.status).toBe(201);
    expect(first.body.version).toMatchObject({
      provider: 'together',
      modelId,
      inputUsdPer1m: 1,
      outputUsdPer1m: 4,
      isActive: true,
      isVerified: false,
    });

    const second = await request(adminApp)
      .post('/api/admin/pricing')
      .set('authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({
        provider: 'together',
        modelId,
        displayName: 'Integration Price Model',
        tier: 'mid',
        inputUsdPer1m: 1.5,
        outputUsdPer1m: 4,
        cachedInputUsdPer1m: 0.15,
        batchDiscountPercent: 0,
        supportsCaching: true,
        supportsBatch: false,
        sourceUrl: 'https://example.com/pricing',
        dateChecked: TODAY,
      });
    expect(second.status).toBe(201);

    const rows = await prisma.priceVersion.findMany({
      where: { provider: 'together', modelId },
      orderBy: { dateChecked: 'desc' },
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].isActive).toBe(true);
    expect(rows[1].isActive).toBe(false);

    const history = await request(app).get(`/api/pricing/together/${modelId}/history`);
    expect(history.status).toBe(200);
    expect(history.body.versions).toHaveLength(2);
    expect(history.body.changes).toHaveLength(1);
    expect(history.body.changes[0].changes).toEqual(
      expect.arrayContaining([
        { field: 'inputUsdPer1m', previous: 1, current: 1.5, percentChange: 50 },
        { field: 'cachedInputUsdPer1m', previous: 0.1, current: 0.15, percentChange: 50 },
      ]),
    );

    const changes = await request(app).get('/api/pricing/changes?limit=200');
    expect(changes.status).toBe(200);
    const entry = changes.body.changes.find(
      (item) => item.provider === 'together' && item.modelId === modelId,
    );
    expect(entry).toBeTruthy();
    expect(entry.changes.length).toBeGreaterThan(0);

    const invalid = await request(adminApp)
      .post('/api/admin/pricing')
      .set('authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({
        provider: 'together',
        modelId,
        displayName: 'Integration Price Model',
        tier: 'mid',
        inputUsdPer1m: 1,
        outputUsdPer1m: 4,
        cachedInputUsdPer1m: 2,
        supportsCaching: true,
        sourceUrl: 'https://example.com/pricing',
        dateChecked: TODAY,
      });
    expect(invalid.status).toBe(422);

    const catalogue = await request(app).get('/api/pricing');
    const active = catalogue.body.models.find((model) => model.modelId === modelId);
    expect(active).toMatchObject({
      inputUsdPer1m: 1.5,
      isVerified: false,
      freshness: { status: 'fresh' },
    });
    expect(active.priceVersionId).toBeTruthy();
  });
});
