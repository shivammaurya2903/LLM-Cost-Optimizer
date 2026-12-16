import {
  INTAKE_REQUIRED_FIELDS,
  intakeDraftSchema,
  workloadLineInputSchema,
} from '@tokenpilot/shared';

import { makeId } from '../hooks/useLocalStorage.js';

export const INTAKE_DRAFT_STORAGE_KEY = 'tokenpilot.intakeDraft.v1';
export const INTAKE_DRAFT_VERSION = 1;

/**
 * @typedef {Object} InferredFieldMeta
 * @property {boolean} inferred
 * @property {number} [confidence]
 * @property {string} [reason]
 */

/**
 * One extracted line as stored in the session draft. Unknown values are null.
 * @typedef {Object} DraftLine
 * @property {string|null} [provider]
 * @property {string|null} [modelId]
 * @property {number|null} [requestsPerMonth]
 * @property {number|null} [inputTokensPerRequest]
 * @property {number|null} [outputTokensPerRequest]
 * @property {string|null} [taskType]
 * @property {string|null} [qualityRequirement]
 * @property {number|null} [repeatedPrefixShare] fraction (0-1)
 * @property {number|null} [batchEligibleShare] fraction (0-1)
 * @property {Record<string, InferredFieldMeta>} [fieldMeta]
 * @property {string[]} [assumptions]
 */

/**
 * The validated extraction draft stored between /intake and /review.
 * @typedef {Object} IntakeDraft
 * @property {DraftLine[]} workloads
 * @property {string} [summary]
 * @property {string[]} [followUpQuestions]
 * @property {string[]} [warnings]
 */

/**
 * Editable representation of one extracted workload. Numbers and shares are
 * strings so a null extracted value can stay visibly empty. `''` always means
 * "the user (or the model) did not provide this"; it is never coerced to a
 * default value.
 *
 * @typedef {Object} ReviewLine
 * @property {string} id
 * @property {string} provider
 * @property {string} modelId
 * @property {string} requestsPerMonth
 * @property {string} inputTokensPerRequest
 * @property {string} outputTokensPerRequest
 * @property {string} taskType
 * @property {string} qualityRequirement
 * @property {string} repeatedPrefixShare percent input (0-100)
 * @property {string} batchEligibleShare percent input (0-100)
 * @property {Record<string, InferredFieldMeta>} fieldMeta
 * @property {string[]} assumptions
 */

const FIELD_ERROR_MESSAGES = Object.freeze({
  provider: 'Choose a supported provider.',
  modelId: 'Choose a model from the current price catalogue.',
  requestsPerMonth: 'Enter a whole number of requests per month (0 or more).',
  inputTokensPerRequest: 'Enter a whole number of input tokens (0 or more).',
  outputTokensPerRequest: 'Enter a whole number of output tokens (0 or more).',
  taskType: 'Choose a task type.',
  qualityRequirement: 'Choose a quality requirement.',
  repeatedPrefixShare: 'Enter a percentage between 0 and 100.',
  batchEligibleShare: 'Enter a percentage between 0 and 100.',
});

/**
 * Persists an extracted draft in sessionStorage using a versioned envelope.
 * Returns false when the draft does not match the shared contract or storage is
 * unavailable; callers must never navigate as if a save succeeded.
 * @param {unknown} draft
 * @returns {boolean}
 */
export function writeIntakeDraft(draft) {
  const parsed = intakeDraftSchema.safeParse(draft);
  if (!parsed.success) return false;
  try {
    sessionStorage.setItem(
      INTAKE_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: INTAKE_DRAFT_VERSION,
        draft: parsed.data,
        savedAt: new Date().toISOString(),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads and normalizes the review draft. Corrupt JSON, wrong versions and
 * drafts that do not match the strict shared schema are rejected (null) so the
 * review screen can show an honest empty state instead of guessing.
 * @returns {{ draft: IntakeDraft, savedAt: string }|null}
 */
export function readIntakeDraft() {
  try {
    const raw = sessionStorage.getItem(INTAKE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const envelope = /** @type {{ version?: unknown, draft?: unknown, savedAt?: unknown }} */ (
      parsed
    );
    if (envelope.version !== INTAKE_DRAFT_VERSION) return null;
    if (typeof envelope.savedAt !== 'string' || envelope.savedAt.trim() === '') return null;
    const draft = intakeDraftSchema.safeParse(envelope.draft);
    if (!draft.success || draft.data.workloads.length === 0) return null;
    return { draft: draft.data, savedAt: envelope.savedAt };
  } catch {
    return null;
  }
}

/** Removes the session draft. Safe when storage is unavailable. */
export function clearIntakeDraft() {
  try {
    sessionStorage.removeItem(INTAKE_DRAFT_STORAGE_KEY);
  } catch {
    // Storage can be disabled; the in-memory review still works.
  }
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function numberToInput(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function shareToPercentInput(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return String(Math.round(value * 1_000_000) / 10_000);
}

/**
 * @param {string} raw
 * @returns {number} NaN for an empty input so schemas reject it instead of
 * coercing to zero.
 */
function numberFromInput(raw) {
  const text = String(raw).trim();
  if (text === '') return Number.NaN;
  return Number(text);
}

/**
 * @param {string} raw percent input (0-100)
 * @returns {number} fraction (0-1), or NaN when empty/invalid
 */
export function percentInputToShare(raw) {
  const value = numberFromInput(raw);
  if (!Number.isFinite(value)) return Number.NaN;
  return value / 100;
}

/**
 * Converts one extracted draft line to editable review state. Nulls become
 * empty strings; nothing is defaulted.
 * @param {DraftLine} line
 * @returns {ReviewLine}
 */
export function draftLineToReviewLine(line) {
  return {
    id: makeId(),
    provider: line.provider ?? '',
    modelId: line.modelId ?? '',
    requestsPerMonth: numberToInput(line.requestsPerMonth),
    inputTokensPerRequest: numberToInput(line.inputTokensPerRequest),
    outputTokensPerRequest: numberToInput(line.outputTokensPerRequest),
    taskType: line.taskType ?? '',
    qualityRequirement: line.qualityRequirement ?? '',
    repeatedPrefixShare: shareToPercentInput(line.repeatedPrefixShare),
    batchEligibleShare: shareToPercentInput(line.batchEligibleShare),
    fieldMeta: line.fieldMeta ?? {},
    assumptions: line.assumptions ?? [],
  };
}

/**
 * @param {IntakeDraft} draft
 * @returns {ReviewLine[]}
 */
export function buildReviewLines(draft) {
  return draft.workloads.map((line) => draftLineToReviewLine(line));
}

/**
 * @param {ReviewLine} line
 * @param {string} field
 * @returns {boolean} true when a required field has no user/model value.
 */
export function isFieldEmpty(line, field) {
  return String(/** @type {any} */ (line)[field] ?? '').trim() === '';
}

/**
 * True only when a value exists and the extraction marked it as inferred.
 * @param {ReviewLine} line
 * @param {string} field
 * @returns {boolean}
 */
export function isInferredField(line, field) {
  const meta = line.fieldMeta?.[field];
  return Boolean(meta && meta.inferred && !isFieldEmpty(line, field));
}

/**
 * Human-readable confidence, e.g. "82% confidence". Null when unavailable.
 * @param {InferredFieldMeta|undefined} meta
 * @returns {string|null}
 */
export function confidenceLabel(meta) {
  if (!meta || typeof meta.confidence !== 'number' || !Number.isFinite(meta.confidence)) {
    return null;
  }
  return `${Math.round(meta.confidence * 100)}% confidence`;
}

/**
 * Title/hint text explaining why a field is marked as inferred.
 * @param {InferredFieldMeta|undefined} meta
 * @returns {string}
 */
export function inferenceSummary(meta) {
  if (!meta) return '';
  const parts = ['Inferred by the extraction'];
  const confidence = confidenceLabel(meta);
  if (confidence) parts.push(confidence);
  if (typeof meta.reason === 'string' && meta.reason.trim() !== '') {
    parts.push(meta.reason.trim());
  }
  return parts.join(' — ');
}

/**
 * Candidate payload for the strict shared workload schema. Empty strings turn
 * into NaN (and therefore fail validation) rather than silently becoming 0.
 * @param {ReviewLine} line
 * @returns {Record<string, unknown>}
 */
export function reviewLineToCandidate(line) {
  return {
    provider: line.provider,
    modelId: String(line.modelId ?? '').trim(),
    requestsPerMonth: numberFromInput(line.requestsPerMonth),
    inputTokensPerRequest: numberFromInput(line.inputTokensPerRequest),
    outputTokensPerRequest: numberFromInput(line.outputTokensPerRequest),
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: percentInputToShare(line.repeatedPrefixShare),
    batchEligibleShare: percentInputToShare(line.batchEligibleShare),
  };
}

/**
 * @typedef {Object} LineValidation
 * @property {Record<string, string>} errors
 * @property {string[]} missing required fields that are still blank
 * @property {Record<string, unknown>|null} payload parsed nine-field line, or null
 */

/**
 * Validates one review line after converting percent inputs to fractions.
 * Membership in the active catalogue is checked only when the catalogue has
 * loaded; otherwise the confirmation button stays blocked for another reason.
 * @param {ReviewLine} line
 * @param {import('./api.js').PricingModel[]} modelsForProvider
 * @param {boolean} catalogueReady
 * @returns {LineValidation}
 */
export function validateReviewLine(line, modelsForProvider = [], catalogueReady = false) {
  const missing = INTAKE_REQUIRED_FIELDS.filter((field) => isFieldEmpty(line, field));
  /** @type {Record<string, string>} */
  const errors = {};

  const parsed = workloadLineInputSchema.safeParse(reviewLineToCandidate(line));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? '');
      if (!field || missing.includes(field) || errors[field]) continue;
      errors[field] = FIELD_ERROR_MESSAGES[field] || 'Check this value.';
    }
  }

  if (catalogueReady && !missing.includes('provider') && !missing.includes('modelId')) {
    const selected = String(line.modelId ?? '').trim();
    if (!modelsForProvider.some((model) => model.modelId === selected)) {
      errors.modelId = FIELD_ERROR_MESSAGES.modelId;
    }
  }

  return {
    errors,
    missing,
    payload: parsed.success ? parsed.data : null,
  };
}

/**
 * @typedef {Object} ReviewValidation
 * @property {Record<string, LineValidation>} perLine
 * @property {number} missingCount
 * @property {number} errorCount
 * @property {Array<Record<string, unknown>>} payload
 * @property {boolean} canConfirm
 */

/**
 * @param {ReviewLine[]} lines
 * @param {Record<string, import('./api.js').PricingModel[]>} modelsByProvider
 * @param {boolean} catalogueReady
 * @returns {ReviewValidation}
 */
export function validateReviewLines(lines, modelsByProvider = {}, catalogueReady = false) {
  /** @type {Record<string, LineValidation>} */
  const perLine = {};
  /** @type {Array<Record<string, unknown>>} */
  const payload = [];
  let missingCount = 0;
  let errorCount = 0;
  let allParsed = lines.length > 0;

  for (const line of lines) {
    const result = validateReviewLine(
      line,
      modelsByProvider[line.provider] ?? [],
      catalogueReady,
    );
    perLine[line.id] = result;
    missingCount += result.missing.length;
    errorCount += Object.keys(result.errors).length;
    if (result.payload) payload.push(result.payload);
    else allParsed = false;
  }

  return {
    perLine,
    missingCount,
    errorCount,
    payload: allParsed ? payload : [],
    canConfirm: allParsed && lines.length > 0 && missingCount === 0 && errorCount === 0,
  };
}
