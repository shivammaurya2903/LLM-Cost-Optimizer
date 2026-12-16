import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { errorHandler } from '../../src/middleware/errorHandler.js';
import { requestId } from '../../src/middleware/requestId.js';
import { createIntakeRouter } from '../../src/routes/intake.js';
import {
  BudgetCheckFailedError,
  BudgetExhaustedError,
} from '../../src/services/budgetService.js';
import {
  LlmInvalidResponseError,
  LlmNotConfiguredError,
  LlmTimeoutError,
  LlmUpstreamError,
} from '../../src/services/llm/client.js';

const VALID_TEXT = 'We send about 10,000 summarization requests per month.';
const DRAFT = {
  workloads: [
    {
      provider: 'openai',
      modelId: 'gpt-4o-mini',
      requestsPerMonth: 10000,
      inputTokensPerRequest: null,
      outputTokensPerRequest: null,
      taskType: 'summarization',
      qualityRequirement: null,
      repeatedPrefixShare: null,
      batchEligibleShare: null,
    },
  ],
  summary: 'One summarization workload.',
  followUpQuestions: ['How many tokens does each request use?'],
};

/**
 * Builds a standalone Express app. It deliberately does not import app.js:
 * the integrator wires the router later.
 * @param {(description: string) => Promise<object>} extract
 */
function buildApp(extract) {
  const app = express();
  app.use(requestId);
  app.use(express.json({ limit: '100kb' }));
  app.use('/api/intake', createIntakeRouter({ extract }));
  app.use(errorHandler);
  return app;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/intake', () => {
  it('returns 200 with only the draft and passes the validated trimmed text', async () => {
    const extract = vi.fn(async () => DRAFT);
    const app = buildApp(extract);

    const response = await request(app)
      .post('/api/intake')
      .send({ text: `   ${VALID_TEXT}   ` });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ draft: DRAFT });
    expect(Object.keys(response.body)).toEqual(['draft']);
    expect(response.body).not.toHaveProperty('usage');
    expect(extract).toHaveBeenCalledTimes(1);
    expect(extract).toHaveBeenCalledWith(VALID_TEXT);
  });

  it('rejects text that is too short before calling the extractor', async () => {
    const extract = vi.fn();
    const app = buildApp(extract);

    const response = await request(app).post('/api/intake').send({ text: 'too short' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(extract).not.toHaveBeenCalled();
  });

  it('rejects unknown request-body keys', async () => {
    const extract = vi.fn();
    const app = buildApp(extract);

    const response = await request(app)
      .post('/api/intake')
      .send({ text: VALID_TEXT, pricePerToken: 0.01 });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(extract).not.toHaveBeenCalled();
  });

  it.each([
    [new LlmNotConfiguredError(), 503, 'LLM_NOT_CONFIGURED'],
    [new BudgetExhaustedError(), 503, 'BUDGET_EXHAUSTED'],
    [new BudgetCheckFailedError(), 503, 'BUDGET_CHECK_FAILED'],
    [new LlmTimeoutError(), 504, 'LLM_TIMEOUT'],
    [new LlmInvalidResponseError(), 422, 'LLM_INVALID_RESPONSE'],
    [new LlmUpstreamError(500), 502, 'LLM_UPSTREAM_ERROR'],
  ])('maps %s to HTTP %i with code %s', async (error, status, code) => {
    const app = buildApp(async () => {
      throw error;
    });

    const response = await request(app).post('/api/intake').send({ text: VALID_TEXT });

    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
    expect(typeof response.body.error.message).toBe('string');
    expect(response.body.error.requestId).toBeTruthy();
  });

  it('does not leak internal error details for unexpected failures', async () => {
    const app = buildApp(async () => {
      throw new Error('SELECT * FROM secrets failed');
    });

    const response = await request(app).post('/api/intake').send({ text: VALID_TEXT });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('secrets');
  });
});
