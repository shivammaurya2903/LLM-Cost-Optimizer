/**
 * Documented routing heuristic (ADR-005).
 *
 * The matrix is a product assumption, not measured routing data: it states what
 * share of a task type's requests at a given quality requirement may be served
 * by the provider's small model. Values are integer percentages (0..100).
 */

import { CostEngineError } from './errors.js';

/** @typedef {'highest'|'high'|'balanced'|'cost_first'} QualityRequirement */
/** @typedef {'classification'|'extraction'|'summarization'|'support_chat'|'content_generation'|'code'|'reasoning'} TaskType */

export const ROUTING_QUALITY_COLUMNS = Object.freeze([
  'highest',
  'high',
  'balanced',
  'cost_first',
]);

/**
 * @type {Readonly<Record<string, Readonly<Record<string, number>>>>}
 */
export const ROUTING_MATRIX = Object.freeze({
  classification: Object.freeze({ highest: 30, high: 45, balanced: 60, cost_first: 75 }),
  extraction: Object.freeze({ highest: 25, high: 40, balanced: 55, cost_first: 70 }),
  summarization: Object.freeze({ highest: 20, high: 35, balanced: 50, cost_first: 65 }),
  support_chat: Object.freeze({ highest: 15, high: 30, balanced: 45, cost_first: 60 }),
  content_generation: Object.freeze({ highest: 5, high: 15, balanced: 30, cost_first: 40 }),
  code: Object.freeze({ highest: 0, high: 10, balanced: 20, cost_first: 30 }),
  reasoning: Object.freeze({ highest: 0, high: 5, balanced: 10, cost_first: 15 }),
});

/**
 * Copy surfaced verbatim in per-line assumptions and documentation.
 */
export const ROUTING_ASSUMPTION_NOTE =
  'Routing uses the documented product-assumption matrix for task type and quality ' +
  'requirement; it is a heuristic, not measured routing behaviour or a guarantee.';

/**
 * Routable percentage for a task type at a quality requirement.
 *
 * @param {string} taskType
 * @param {string} qualityRequirement
 * @returns {number} integer percentage between 0 and 100
 * @throws {CostEngineError} `INVALID_LINE` when either enum value is unknown
 */
export function routingSharePercent(taskType, qualityRequirement) {
  const row = Object.prototype.hasOwnProperty.call(ROUTING_MATRIX, taskType)
    ? ROUTING_MATRIX[taskType]
    : null;
  if (!row) {
    throw new CostEngineError(
      'INVALID_LINE',
      `Unknown task type "${String(taskType)}" for the routing heuristic.`,
      { field: 'taskType', value: taskType },
    );
  }
  if (!Object.prototype.hasOwnProperty.call(row, qualityRequirement)) {
    throw new CostEngineError(
      'INVALID_LINE',
      `Unknown quality requirement "${String(qualityRequirement)}" for task type "${taskType}".`,
      { field: 'qualityRequirement', value: qualityRequirement },
    );
  }
  return row[qualityRequirement];
}
