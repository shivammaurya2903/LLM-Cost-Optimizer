import express from 'express';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/services/reportService.js', () => ({
  getPublicReport: vi.fn(async () => ({
    publicId: 'abc123def456ghi789jkl0',
    pricingCheckedAt: '2026-12-16',
    baselineMonthlyCost: 4820,
    optimizedMonthlyCost: 3410,
    monthlySavings: 1410,
    annualSavings: 16920,
    savingsPercentage: 29.2541,
    thresholds: { level: 'high' },
  })),
  createReport: vi.fn(),
}));

import { errorHandler, notFound } from '../../src/middleware/errorHandler.js';
import { requestId } from '../../src/middleware/requestId.js';
import reportsRouter from '../../src/routes/reports.js';

/** @type {import('express').Express} */
let app;

beforeAll(() => {
  app = express();
  app.use(requestId);
  app.use('/api/reports', reportsRouter);
  app.use(notFound);
  app.use(errorHandler);
});

/**
 * Collects binary bodies so the PNG can be inspected.
 * @param {import('http').IncomingMessage} res
 * @param {(error: Error|null, body?: Buffer) => void} callback
 */
function binaryParser(res, callback) {
  /** @type {Buffer[]} */
  const chunks = [];
  res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
  res.on('error', (error) => callback(error));
}

describe('GET /api/reports/:publicId/og.png', () => {
  it('serves a dynamic PNG with cache headers', async () => {
    const res = await request(app)
      .get('/api/reports/abc123def456ghi789jkl0/og.png')
      .buffer(true)
      .parse(binaryParser);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/png');
    expect(res.headers['cache-control']).toContain('max-age=3600');
    expect(res.body.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect(res.body.readUInt32BE(16)).toBe(1200);
    expect(res.body.readUInt32BE(20)).toBe(630);
  });

  it('rejects a malformed public id with the shared error envelope', async () => {
    const res = await request(app).get('/api/reports/nope/og.png');

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});
