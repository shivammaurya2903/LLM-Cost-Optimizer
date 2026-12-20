import { describe, expect, it, vi } from 'vitest';

import {
  createLlmClient,
  LlmInvalidResponseError,
  LlmNotConfiguredError,
  LlmTimeoutError,
  LlmUpstreamError,
  stripJsonFences,
} from '../../../src/services/llm/client.js';

/** Runtime-generated synthetic marker; no credential literal exists in source. */
const syntheticKey = `synthetic-${crypto.randomUUID()}`;

const VALID_DRAFT = {
  workloads: [
    {
      provider: 'openai',
      modelId: 'gpt-4o-mini',
      requestsPerMonth: 10000,
      inputTokensPerRequest: 800,
      outputTokensPerRequest: 200,
      taskType: 'summarization',
      qualityRequirement: 'balanced',
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 0,
      fieldMeta: {
        provider: { inferred: true, confidence: 0.9, reason: 'inferred from the model name' },
      },
      assumptions: [],
    },
  ],
  summary: 'One summarization workload.',
  followUpQuestions: [],
  warnings: [],
};

const NULL_DRAFT = {
  workloads: [
    {
      provider: null,
      modelId: null,
      requestsPerMonth: null,
      inputTokensPerRequest: null,
      outputTokensPerRequest: null,
      taskType: null,
      qualityRequirement: null,
      repeatedPrefixShare: null,
      batchEligibleShare: null,
    },
  ],
  summary: 'The description did not include usage figures.',
  followUpQuestions: ['How many requests per month do you send?'],
};

/**
 * @param {string} content
 * @param {{ prompt_tokens?: number, completion_tokens?: number }} [usage]
 */
function completion(content, usage = { prompt_tokens: 111, completion_tokens: 22 }) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ index: 0, message: { role: 'assistant', content } }],
      usage,
    }),
  };
}

/**
 * @param {Array<unknown>} responses
 * @param {object} [options]
 */
function makeClient(responses, options = {}) {
  const fetchImpl = vi.fn();
  for (const response of responses) fetchImpl.mockResolvedValueOnce(response);
  const client = createLlmClient({
    fetchImpl,
    apiKey: syntheticKey,
    baseUrl: 'https://llm.example/v1/',
    model: 'gpt-4o-mini',
    requestTimeoutMs: 500,
    overallDeadlineMs: 2000,
    ...options,
  });
  return { client, fetchImpl };
}

/** @param {import('vitest').Mock} fetchImpl @param {number} index */
function requestBody(fetchImpl, index = 0) {
  return JSON.parse(fetchImpl.mock.calls[index][1].body);
}

describe('LLM client', () => {
  it('posts an OpenAI-compatible request and returns the validated draft with usage', async () => {
    const { client, fetchImpl } = makeClient([
      completion(`\`\`\`json\n${JSON.stringify(VALID_DRAFT)}\n\`\`\``, {
        prompt_tokens: 111,
        completion_tokens: 22,
      }),
    ]);

    const result = await client.extractDraft('We send 10,000 summarization requests per month.');

    expect(result.draft).toEqual(VALID_DRAFT);
    expect(result.usage).toEqual({ inputTokens: 111, outputTokens: 22 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://llm.example/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers.authorization).toBe(`Bearer ${syntheticKey}`);
    const body = requestBody(fetchImpl);
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.temperature).toBe(0);
    expect(body.max_tokens).toBe(2000);
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0]).toMatchObject({ role: 'system' });
    expect(body.messages[1]).toMatchObject({ role: 'user' });
    expect(body.messages[1].content).toContain('We send 10,000 summarization requests per month.');
  });

  it('repairs invalid JSON exactly once and returns the repaired draft', async () => {
    const { client, fetchImpl } = makeClient([
      completion('this is not json', { prompt_tokens: 50, completion_tokens: 5 }),
      completion(JSON.stringify(VALID_DRAFT), { prompt_tokens: 111, completion_tokens: 22 }),
    ]);

    const result = await client.extractDraft('We send 10,000 summarization requests per month.');

    expect(result.draft).toEqual(VALID_DRAFT);
    expect(result.usage).toEqual({ inputTokens: 161, outputTokens: 27 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    const repairBody = requestBody(fetchImpl, 1);
    expect(repairBody.messages).toHaveLength(4);
    expect(repairBody.messages[2]).toMatchObject({ role: 'assistant', content: 'this is not json' });
    expect(repairBody.messages[3].role).toBe('user');
    expect(repairBody.messages[3].content.toLowerCase()).toContain('rejected');
    expect(repairBody.messages[3].content.toLowerCase()).toContain('validation issues');
  });

  it('reports usage for every paid attempt and checks the budget before repair', async () => {
    const { client } = makeClient([
      completion('this is not json', { prompt_tokens: 50, completion_tokens: 5 }),
      completion(JSON.stringify(VALID_DRAFT), { prompt_tokens: 111, completion_tokens: 22 }),
    ]);
    const onUsage = vi.fn();
    const beforeRepair = vi.fn();

    await client.extractDraft('We send 10,000 summarization requests per month.', {
      onUsage,
      beforeRepair,
    });

    expect(onUsage).toHaveBeenNthCalledWith(1, { inputTokens: 50, outputTokens: 5 });
    expect(onUsage).toHaveBeenNthCalledWith(2, { inputTokens: 111, outputTokens: 22 });
    expect(beforeRepair).toHaveBeenCalledTimes(1);
  });

  it('fails with LLM_INVALID_RESPONSE when both attempts are invalid JSON', async () => {
    const { client, fetchImpl } = makeClient([
      completion('{"workloads": "not-an-array"}'),
      completion('{"workloads": "still-not-an-array"}'),
    ]);

    const error = await client
      .extractDraft('We send 10,000 summarization requests per month.')
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(LlmInvalidResponseError);
    expect(error.name).toBe('LlmInvalidResponseError');
    expect(error.issues.length).toBeGreaterThan(0);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('rejects unknown keys because the intake schema is strict', async () => {
    const withExtraKey = { ...VALID_DRAFT, pricing: { estimatedMonthlyUsd: 42 } };
    const { client, fetchImpl } = makeClient([
      completion(JSON.stringify(withExtraKey)),
      completion(JSON.stringify(withExtraKey)),
    ]);

    const error = await client
      .extractDraft('We send 10,000 summarization requests per month.')
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(LlmInvalidResponseError);
    expect(error.issues.join(' ')).toMatch(/Unrecognized key/);
    expect(error.issues.join(' ')).toContain('pricing');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('accepts null numeric unknowns instead of inventing values', async () => {
    const { client, fetchImpl } = makeClient([completion(JSON.stringify(NULL_DRAFT))]);

    const result = await client.extractDraft('We use a model for summarization.');

    expect(result.draft).toEqual(NULL_DRAFT);
    expect(result.draft.workloads[0].requestsPerMonth).toBeNull();
    expect(result.draft.workloads[0].inputTokensPerRequest).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('maps an aborted request to LLM_TIMEOUT', async () => {
    const fetchImpl = vi.fn(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            const error = new Error('The operation was aborted.');
            error.name = 'AbortError';
            reject(error);
          });
        }),
    );
    const client = createLlmClient({
      fetchImpl,
      apiKey: syntheticKey,
      baseUrl: 'https://llm.example/v1',
      requestTimeoutMs: 10,
      overallDeadlineMs: 100,
    });

    const error = await client
      .extractDraft('We send 10,000 summarization requests per month.')
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(LlmTimeoutError);
    expect(error.name).toBe('LlmTimeoutError');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('reports missing configuration without calling the provider', async () => {
    const fetchImpl = vi.fn();
    const client = createLlmClient({ fetchImpl, apiKey: '   ' });

    await expect(
      client.extractDraft('We send 10,000 summarization requests per month.'),
    ).rejects.toBeInstanceOf(LlmNotConfiguredError);
    expect(client.isConfigured()).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('maps non-2xx responses to LLM_UPSTREAM_ERROR without leaking the body', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({
        error: { code: 'rate_limit_exceeded', message: 'secret upstream detail' },
      }),
    });
    const client = createLlmClient({
      fetchImpl,
      apiKey: syntheticKey,
      baseUrl: 'https://llm.example/v1',
    });

    const error = await client
      .extractDraft('We send 10,000 summarization requests per month.')
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(LlmUpstreamError);
    expect(error.status).toBe(429);
    expect(error.upstreamCode).toBe('rate_limit_exceeded');
    expect(error.message).toContain('429');
    expect(error.message).not.toContain('secret upstream detail');
    expect(error.message).not.toContain(syntheticKey);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('records a conservative estimate and flags it when the provider omits usage', async () => {
    const { client } = makeClient([
      {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { role: 'assistant', content: JSON.stringify(VALID_DRAFT) } }],
        }),
      },
    ]);
    const onUsage = vi.fn();

    const result = await client.extractDraft('We send 10,000 summarization requests per month.', {
      onUsage,
    });

    expect(result.usageEstimated).toBe(true);
    expect(result.usage.outputTokens).toBe(2000);
    expect(result.usage.inputTokens).toBeGreaterThan(64);
    expect(onUsage).toHaveBeenCalledWith(result.usage);
    expect(result.usage.inputTokens).toBeGreaterThan(0);
  });

  it('strips optional markdown fences', () => {
    expect(stripJsonFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripJsonFences('```\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripJsonFences('{"a":1}')).toBe('{"a":1}');
  });
});
