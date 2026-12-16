import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app.js';

const validLine = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 1000,
  inputTokensPerRequest: 800,
  outputTokensPerRequest: 300,
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.2,
};

describe('report API boundary validation (no database needed)', () => {
  it('rejects an empty workload list with the shared validation envelope', async () => {
    const res = await request(app).post('/api/reports').send({ workloadLines: [] });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('rejects unknown fields instead of silently accepting client prices', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ workloadLines: [{ ...validLine, monthlyCost: 1 }] });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects an invalid share value before any pricing work', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ workloadLines: [{ ...validLine, repeatedPrefixShare: 1.4 }] });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects an unsupported provider enum', async () => {
    const res = await request(app)
      .post('/api/reports')
      .send({ workloadLines: [{ ...validLine, provider: 'acme' }] });

    expect(res.status).toBe(422);
  });

  it('rejects malformed public report ids', async () => {
    const res = await request(app).get('/api/reports/short');

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});
