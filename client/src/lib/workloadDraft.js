import {
  LIMITS,
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
} from '@tokenpilot/shared/enums';

import { makeId } from '../hooks/useLocalStorage.js';

export const DRAFT_STORAGE_KEY = 'tokenpilot.draft.v1';

/**
 * @typedef {Object} WorkloadLine
 * @property {string} id
 * @property {string} provider
 * @property {string} modelId
 * @property {string} requestsPerMonth
 * @property {string} inputTokensPerRequest
 * @property {string} outputTokensPerRequest
 * @property {string} taskType
 * @property {string} qualityRequirement
 * @property {string} repeatedPrefixShare percent (0-100)
 * @property {string} batchEligibleShare percent (0-100)
 */

/**
 * @param {Partial<WorkloadLine>} [overrides]
 * @returns {WorkloadLine}
 */
export function newLine(overrides = {}) {
  return {
    id: makeId(),
    provider: 'openai',
    modelId: '',
    requestsPerMonth: '',
    inputTokensPerRequest: '',
    outputTokensPerRequest: '',
    taskType: 'summarization',
    qualityRequirement: 'balanced',
    repeatedPrefixShare: '',
    batchEligibleShare: '',
    ...overrides,
  };
}

/**
 * Validates and normalizes a stored draft. Returns null when the payload is
 * unusable so the caller can fall back to a fresh form. Never silently drops a
 * valid line; invalid enum values fall back to defaults.
 * @param {unknown} parsed
 * @returns {WorkloadLine[]|null}
 */
export function readDraft(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  const envelope = /** @type {{ version?: unknown, value?: unknown }} */ (parsed);
  if (envelope.version !== 1 || !Array.isArray(envelope.value)) return null;
  if (envelope.value.length < 1 || envelope.value.length > LIMITS.maxWorkloadLines) return null;

  const lines = envelope.value
    .filter((line) => line && typeof line === 'object')
    .map((line) => {
      const stored = /** @type {Record<string, unknown>} */ (line);
      const base = newLine();
      /** @type {WorkloadLine} */
      const restored = {
        id: typeof stored.id === 'string' && stored.id ? stored.id : base.id,
        provider: PROVIDERS.includes(/** @type {any} */ (stored.provider))
          ? String(stored.provider)
          : 'openai',
        modelId: typeof stored.modelId === 'string' ? stored.modelId : '',
        requestsPerMonth: toInputString(stored.requestsPerMonth),
        inputTokensPerRequest: toInputString(stored.inputTokensPerRequest),
        outputTokensPerRequest: toInputString(stored.outputTokensPerRequest),
        taskType: TASK_TYPES.includes(/** @type {any} */ (stored.taskType))
          ? String(stored.taskType)
          : base.taskType,
        qualityRequirement: QUALITY_REQUIREMENTS.includes(
          /** @type {any} */ (stored.qualityRequirement),
        )
          ? String(stored.qualityRequirement)
          : base.qualityRequirement,
        repeatedPrefixShare: toInputString(stored.repeatedPrefixShare),
        batchEligibleShare: toInputString(stored.batchEligibleShare),
      };
      return restored;
    });

  return lines.length > 0 ? lines.slice(0, LIMITS.maxWorkloadLines) : null;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function toInputString(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string') return value;
  return '';
}

/**
 * Converts a percent input (0-100) to a fraction. Returns NaN for invalid input.
 * @param {string} raw
 * @returns {number}
 */
export function percentToShare(raw) {
  if (String(raw).trim() === '') return Number.NaN;
  return Number(raw) / 100;
}
