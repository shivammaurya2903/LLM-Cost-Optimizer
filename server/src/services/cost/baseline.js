/**
 * Baseline monthly cost for one workload line on its selected model.
 *
 * Baseline uses list input/output prices only: no caching, no batch, no
 * Meterline assumption. Costs are integer nano-USD (ADR-006).
 */

import { tokenCostNano, toFiniteNumber } from './money.js';

/**
 * @typedef {Object} BaselineCost
 * @property {number} inputCostNano
 * @property {number} outputCostNano
 * @property {number} totalCostNano
 */

/**
 * @param {{requestsPerMonth:number, inputTokensPerRequest:number, outputTokensPerRequest:number}} line
 * @param {import('./catalogue.js').CatalogueModel} model
 * @returns {BaselineCost}
 */
export function computeBaseline(line, model) {
  const requests = toFiniteNumber(line && line.requestsPerMonth);
  const inputTokensPerRequest = toFiniteNumber(line && line.inputTokensPerRequest);
  const outputTokensPerRequest = toFiniteNumber(line && line.outputTokensPerRequest);

  const inputCostNano = tokenCostNano(
    requests * inputTokensPerRequest,
    model && model.inputUsdPer1m,
  );
  const outputCostNano = tokenCostNano(
    requests * outputTokensPerRequest,
    model && model.outputUsdPer1m,
  );

  return {
    inputCostNano,
    outputCostNano,
    totalCostNano: inputCostNano + outputCostNano,
  };
}
