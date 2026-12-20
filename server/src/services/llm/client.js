import { intakeDraftSchema } from '@tokenpilot/shared';

import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { buildUserPrompt, SYSTEM_PROMPT } from './prompts.js';

/** Per-attempt request timeout (ADR-011). */
export const REQUEST_TIMEOUT_MS = 20_000;
/** Overall budget for the first attempt plus at most one repair (ADR-011). */
export const OVERALL_DEADLINE_MS = 25_000;
/** All OpenAI-compatible providers are recorded under this provider family. */
export const LLM_PROVIDER = 'openai';
/** Hard cap on generated tokens per attempt, bounding provider spend. */
export const MAX_RESPONSE_TOKENS = 2_000;

/**
 * @param {{inputTokens?: number, outputTokens?: number}} left
 * @param {{inputTokens?: number, outputTokens?: number}} right
 * @returns {{inputTokens: number, outputTokens: number}}
 */
function sumUsage(left, right) {
  return {
    inputTokens: (left?.inputTokens ?? 0) + (right?.inputTokens ?? 0),
    outputTokens: (left?.outputTokens ?? 0) + (right?.outputTokens ?? 0),
  };
}

/** The provider call could not start because no API key is configured. */
export class LlmNotConfiguredError extends Error {
  /** @param {string} [message] */
  constructor(message = 'LLM intake is not configured.') {
    super(message);
    this.name = 'LlmNotConfiguredError';
  }
}

/** The provider did not answer within the per-attempt or overall deadline. */
export class LlmTimeoutError extends Error {
  /** @param {string} [message] */
  constructor(message = 'The LLM request timed out.') {
    super(message);
    this.name = 'LlmTimeoutError';
  }
}

/**
 * The provider answered with a non-2xx status or could not be reached.
 * Carries only the status and an optional sanitized provider code: never the
 * response body, headers or request credentials.
 */
export class LlmUpstreamError extends Error {
  /**
   * @param {number} status HTTP status, 0 when no response was received
   * @param {string|null} [upstreamCode] sanitized provider error code
   */
  constructor(status, upstreamCode = null) {
    const message =
      status > 0
        ? `The LLM provider responded with status ${status}${
            upstreamCode ? ` (code ${upstreamCode})` : ''
          }.`
        : 'The LLM provider could not be reached.';
    super(message);
    this.name = 'LlmUpstreamError';
    this.status = status;
    this.upstreamCode = upstreamCode;
  }
}

/** The provider replied, but the content failed JSON parsing or the strict schema. */
export class LlmInvalidResponseError extends Error {
  /**
   * @param {string} [message]
   * @param {string[]} [issues] validation issues safe for repair prompts
   */
  constructor(
    message = 'The LLM returned a response that could not be validated.',
    issues = [],
  ) {
    super(message);
    this.name = 'LlmInvalidResponseError';
    this.issues = issues;
  }
}

/**
 * @param {string} text
 * @param {number} maxLength
 * @returns {string}
 */
function truncate(text, maxLength) {
  return text.length <= maxLength ? text : `${text.slice(0, maxLength)}...`;
}

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function isAbortError(error) {
  const candidate = /** @type {{ name?: string, cause?: { name?: string } }} */ (error ?? {});
  return (
    candidate.name === 'AbortError' ||
    candidate.name === 'TimeoutError' ||
    candidate.cause?.name === 'AbortError'
  );
}

/**
 * Strips an optional single markdown code fence around a JSON document.
 * @param {string} text
 * @returns {string}
 */
export function stripJsonFences(text) {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

/**
 * @param {import('zod').ZodError} error
 * @returns {string[]}
 */
function formatValidationIssues(error) {
  return error.issues.slice(0, 20).map((issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : '(root)';
    return truncate(`${field}: ${issue.message}`, 300);
  });
}

/**
 * @param {unknown} payload
 * @returns {{ inputTokens: number, outputTokens: number, reported: boolean }}
 */
function normalizeUsage(payload) {
  const usage = /** @type {{ usage?: { prompt_tokens?: unknown, completion_tokens?: unknown } }} */ (
    payload ?? {}
  ).usage;
  const prompt = Number(usage?.prompt_tokens);
  const completion = Number(usage?.completion_tokens);
  // A real prompt always has at least one input token; zero/absent values are
  // treated as unreported so the conservative estimate accounts for the call.
  const hasPrompt = Number.isFinite(prompt) && prompt > 0;
  const hasCompletion = Number.isFinite(completion) && completion >= 0;
  return {
    inputTokens: hasPrompt ? Math.trunc(prompt) : 0,
    outputTokens: hasCompletion ? Math.trunc(completion) : 0,
    reported: hasPrompt && hasCompletion,
  };
}

/**
 * Conservative spend estimate used when a provider omits token usage. Without
 * it an unaccounted paid call would silently widen the $5/day cap; estimating
 * from prompt length and the hard output cap can only over-count, never under.
 * @param {Array<{ role: string, content: string }>} messages
 * @returns {{ inputTokens: number, outputTokens: number }}
 */
function conservativeUsage(messages) {
  const characters = messages.reduce((sum, message) => sum + String(message.content ?? '').length, 0);
  return {
    inputTokens: Math.ceil(characters / 2) + 64,
    outputTokens: MAX_RESPONSE_TOKENS,
  };
}

/**
 * Returns reported usage, or a logged conservative estimate when the provider
 * omitted usage (or returned only one side of it). Fail-closed for the budget:
 * callers always record a non-zero amount for any completed paid attempt.
 * @param {{ usage: { inputTokens: number, outputTokens: number }, usageReported: boolean }} result
 * @param {Array<{ role: string, content: string }>} messages
 * @returns {{ usage: { inputTokens: number, outputTokens: number }, estimated: boolean }}
 */
function accountAttemptUsage(result, messages) {
  if (result.usageReported) {
    return { usage: result.usage, estimated: false };
  }
  const usage = conservativeUsage(messages);
  logger.warn('llm_usage_missing_estimated', usage);
  return { usage, estimated: true };
}

/**
 * Best-effort extract of a sanitized provider error code. The body is never
 * propagated or logged; only a short `code`/`type` token is kept.
 * @param {{ json?: () => Promise<unknown> }} response
 * @returns {Promise<string|null>}
 */
async function readUpstreamCode(response) {
  try {
    if (typeof response.json !== 'function') return null;
    const body = /** @type {{ error?: { code?: unknown, type?: unknown } }} */ (
      await response.json()
    );
    const code = body?.error?.code ?? body?.error?.type;
    return typeof code === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

/**
 * @param {string[]} issues
 * @returns {string}
 */
function buildRepairMessage(issues) {
  const listed = issues
    .slice(0, 10)
    .map((issue) => `- ${issue}`)
    .join('\n');
  return `Your previous response was rejected by the server's JSON schema. Fix every issue below and return the corrected JSON object only. Do not add markdown, code fences or explanation.

Validation issues:
${listed}`;
}

/**
 * Parses and strictly validates provider content.
 * @param {string|null} content
 * @returns {{ draft: import('zod').infer<typeof intakeDraftSchema> | null, issues: string[] }}
 */
function parseDraft(content) {
  if (typeof content !== 'string' || content.trim() === '') {
    return { draft: null, issues: ['The provider returned no message content.'] };
  }

  let json;
  try {
    json = JSON.parse(stripJsonFences(content));
  } catch (error) {
    return {
      draft: null,
      issues: [
        `The response was not valid JSON: ${truncate(
          error instanceof Error ? error.message : String(error),
          300,
        )}`,
      ],
    };
  }

  const parsed = intakeDraftSchema.safeParse(json);
  if (!parsed.success) {
    return { draft: null, issues: formatValidationIssues(parsed.error) };
  }
  return { draft: parsed.data, issues: [] };
}

/**
 * Creates an OpenAI-compatible chat-completions client. Everything is
 * injectable so tests never touch the network.
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   baseUrl?: string,
 *   apiKey?: string,
 *   model?: string,
 *   requestTimeoutMs?: number,
 *   overallDeadlineMs?: number,
 *   now?: () => number,
 * }} [options]
 */
export function createLlmClient({
  fetchImpl = globalThis.fetch,
  baseUrl = env.LLM_BASE_URL,
  apiKey = env.LLM_API_KEY,
  model = env.LLM_MODEL,
  requestTimeoutMs = REQUEST_TIMEOUT_MS,
  overallDeadlineMs = OVERALL_DEADLINE_MS,
  now = Date.now,
} = {}) {
  const endpointUrl = `${String(baseUrl ?? '').trim().replace(/\/+$/, '')}/chat/completions`;
  const secret = typeof apiKey === 'string' ? apiKey.trim() : '';

  /** @returns {boolean} */
  function isConfigured() {
    return secret.length > 0;
  }

  /**
   * Executes one provider request. Resolves with content (possibly null) and
   * token usage; throws typed transport errors.
   * @param {Array<{ role: 'system'|'user'|'assistant', content: string }>} messages
   * @param {number} timeoutMs
   * @returns {Promise<{ content: string|null, usage: { inputTokens: number, outputTokens: number }, usageReported: boolean }>}
   */
  async function postChat(messages, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(1, Math.trunc(timeoutMs)));

    try {
      let response;
      try {
        response = await fetchImpl(endpointUrl, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${secret}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0,
            max_tokens: MAX_RESPONSE_TOKENS,
            response_format: { type: 'json_object' },
            messages,
          }),
          signal: controller.signal,
        });
      } catch (error) {
        if (isAbortError(error)) throw new LlmTimeoutError();
        throw new LlmUpstreamError(0);
      }

      if (!response.ok) {
        throw new LlmUpstreamError(response.status, await readUpstreamCode(response));
      }

      let payload;
      try {
        payload = await response.json();
      } catch (error) {
        if (isAbortError(error)) throw new LlmTimeoutError();
        return {
          content: null,
          usage: { inputTokens: 0, outputTokens: 0 },
          usageReported: false,
        };
      }

      const choice = /** @type {{ choices?: Array<{ message?: { content?: unknown } }> }} */ (
        payload ?? {}
      ).choices?.[0];
      const rawContent = choice?.message?.content;
      const content = typeof rawContent === 'string' ? rawContent : null;
      const usage = normalizeUsage(payload);

      return {
        content,
        usage: { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens },
        usageReported: usage.reported,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Extracts a validated intake draft from a plain-English description.
   * One repair attempt is made when the first answer is unparseable or
   * schema-invalid (ADR-011); no repair is attempted after a timeout.
   *
   * Usage is reported per provider attempt through `onUsage`, so every paid
   * call is accounted even when the first attempt needs a repair or fails.
   * `beforeRepair` runs after the first attempt is recorded and before the
   * second paid call, allowing the caller to re-check the budget.
   *
   * @param {string} description
   * @param {{
   *   onUsage?: (usage: {inputTokens:number, outputTokens:number}) => Promise<void>|void,
   *   beforeRepair?: () => Promise<void>|void,
   * }} [hooks]
   * @returns {Promise<{ draft: import('zod').infer<typeof intakeDraftSchema>, usage: { inputTokens: number, outputTokens: number }, usageEstimated: boolean }>}
   */
  async function extractDraft(description, hooks = {}) {
    if (!isConfigured()) throw new LlmNotConfiguredError();

    const deadlineAt = now() + overallDeadlineMs;
    /** @type {Array<{ role: 'system'|'user'|'assistant', content: string }>} */
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildUserPrompt(description) },
    ];

    const firstTimeout = Math.min(requestTimeoutMs, Math.max(1, deadlineAt - now()));
    const first = await postChat(messages, firstTimeout);
    const firstUsage = accountAttemptUsage(first, messages);
    if (hooks.onUsage) await hooks.onUsage(firstUsage.usage);
    let totalUsage = sumUsage(firstUsage.usage, {});
    const firstParsed = parseDraft(first.content);
    if (firstParsed.draft) {
      return {
        draft: firstParsed.draft,
        usage: totalUsage,
        usageEstimated: firstUsage.estimated,
      };
    }

    const remaining = deadlineAt - now();
    if (remaining <= 0) {
      throw new LlmInvalidResponseError(
        'The LLM response failed validation and no time remained for a repair attempt.',
        firstParsed.issues,
      );
    }

    if (hooks.beforeRepair) await hooks.beforeRepair();

    /** @type {Array<{ role: 'system'|'user'|'assistant', content: string }>} */
    const repairMessages = [...messages];
    if (typeof first.content === 'string' && first.content.trim() !== '') {
      repairMessages.push({ role: 'assistant', content: truncate(first.content, 8_000) });
    }
    repairMessages.push({ role: 'user', content: buildRepairMessage(firstParsed.issues) });

    const repair = await postChat(
      repairMessages,
      Math.min(requestTimeoutMs, Math.max(1, deadlineAt - now())),
    );
    const repairUsage = accountAttemptUsage(repair, repairMessages);
    if (hooks.onUsage) await hooks.onUsage(repairUsage.usage);
    totalUsage = sumUsage(totalUsage, repairUsage.usage);
    const repairedParsed = parseDraft(repair.content);
    if (repairedParsed.draft) {
      return {
        draft: repairedParsed.draft,
        usage: totalUsage,
        usageEstimated: firstUsage.estimated || repairUsage.estimated,
      };
    }

    throw new LlmInvalidResponseError(
      'The LLM response was still invalid after one repair attempt.',
      repairedParsed.issues,
    );
  }

  return {
    extractDraft,
    isConfigured,
    provider: LLM_PROVIDER,
    model,
  };
}

/** Default client bound to env configuration and the global fetch. */
export const llmClient = createLlmClient();
