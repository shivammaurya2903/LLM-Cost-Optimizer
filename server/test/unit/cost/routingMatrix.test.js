import { describe, expect, it } from 'vitest';

import { CostEngineError } from '../../../src/services/cost/errors.js';
import {
  ROUTING_ASSUMPTION_NOTE,
  ROUTING_MATRIX,
  routingSharePercent,
} from '../../../src/services/cost/routingMatrix.js';

const EXPECTED_MATRIX = {
  classification: { highest: 30, high: 45, balanced: 60, cost_first: 75 },
  extraction: { highest: 25, high: 40, balanced: 55, cost_first: 70 },
  summarization: { highest: 20, high: 35, balanced: 50, cost_first: 65 },
  support_chat: { highest: 15, high: 30, balanced: 45, cost_first: 60 },
  content_generation: { highest: 5, high: 15, balanced: 30, cost_first: 40 },
  code: { highest: 0, high: 10, balanced: 20, cost_first: 30 },
  reasoning: { highest: 0, high: 5, balanced: 10, cost_first: 15 },
};

/** @param {() => unknown} fn */
function captureError(fn) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Expected the function to throw.');
}

describe('routing matrix', () => {
  it('exposes the exact documented 7x4 percentages', () => {
    expect(ROUTING_MATRIX).toEqual(EXPECTED_MATRIX);
    expect(ROUTING_ASSUMPTION_NOTE).toMatch(/heuristic/i);
  });

  it('returns the routable percentage for a task/quality pair', () => {
    expect(routingSharePercent('classification', 'highest')).toBe(30);
    expect(routingSharePercent('classification', 'cost_first')).toBe(75);
    expect(routingSharePercent('reasoning', 'highest')).toBe(0);
    expect(routingSharePercent('code', 'balanced')).toBe(20);
    expect(routingSharePercent('support_chat', 'cost_first')).toBe(60);
  });

  it('rejects unknown enum values with INVALID_LINE', () => {
    const taskError = captureError(() => routingSharePercent('translation', 'balanced'));
    expect(taskError).toBeInstanceOf(CostEngineError);
    expect(taskError.code).toBe('INVALID_LINE');
    expect(taskError.details.field).toBe('taskType');

    const qualityError = captureError(() =>
      routingSharePercent('summarization', 'fastest'),
    );
    expect(qualityError).toBeInstanceOf(CostEngineError);
    expect(qualityError.code).toBe('INVALID_LINE');
    expect(qualityError.details.field).toBe('qualityRequirement');
  });
});
