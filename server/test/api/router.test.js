import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { errorHandler, notFound } from '../../src/middleware/errorHandler.js';
import { requestId } from '../../src/middleware/requestId.js';
import { createRecommendRouter } from '../../src/routes/router.js';

const MODELS = [
  {
    provider: 'openai',
    modelId: 'gpt-small',
    displayName: 'GPT Small',
    tier: 'small',
    inputUsdPer1m: 0.1,
    outputUsdPer1m: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    dateChecked: '2026-12-16',
    priceVersionId: '1',
    isVerified: true,
  },
  {
    provider: 'openai',
    modelId: 'gpt-mid',
    displayName: 'GPT Mid',
    tier: 'mid',
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    dateChecked: '2026-12-16',
    priceVersionId: '2',
    isVerified: true,
  },
];

function buildApp(loadCatalogue = async () => MODELS) {
  const app = express();
  app.use(requestId);
  app.use(express.json({ limit: '100kb' }));
  app.use('/api/router', createRecommendRouter({ loadCatalogue }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const validBody = {
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  requestsPerMonth: 10_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 500,
};

describe('POST /api/router/recommend', () => {
  it('returns an explainable recommendation from the injected catalogue', async () => {
    const res = await request(buildApp()).post('/api/router/recommend').send(validBody);

    expect(res.status).toBe(200);
    expect(res.body.recommendation.selected).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-small',
      estimatedMonthlyCost: 3.5,
    });
    expect(Array.isArray(res.body.recommendation.explanation)).toBe(true);
    expect(res.body.recommendation.candidates).toHaveLength(2);
  });

  it('applies quality and capability constraints through the HTTP contract', async () => {
    const res = await request(buildApp())
      .post('/api/router/recommend')
      .send({ ...validBody, qualityRequirement: 'high' });

    expect(res.status).toBe(200);
    expect(res.body.recommendation.selected.modelId).toBe('gpt-mid');
    expect(res.body.recommendation.excluded).toHaveLength(1);
  });

  it('rejects unknown fields so clients cannot inject prices', async () => {
    const res = await request(buildApp())
      .post('/api/router/recommend')
      .send({ ...validBody, inputUsdPer1m: 0.0001 });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects invalid enums and negative counts', async () => {
    const badTask = await request(buildApp())
      .post('/api/router/recommend')
      .send({ ...validBody, taskType: 'translation' });
    expect(badTask.status).toBe(422);

    const negative = await request(buildApp())
      .post('/api/router/recommend')
      .send({ ...validBody, requestsPerMonth: -1 });
    expect(negative.status).toBe(422);
  });

  it('fails clearly when the catalogue is unavailable', async () => {
    const res = await request(buildApp(async () => []))
      .post('/api/router/recommend')
      .send(validBody);

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});
