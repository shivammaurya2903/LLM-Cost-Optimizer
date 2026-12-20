/**
 * Public entry point of the deterministic cost engine.
 *
 * `analyzeWorkloads(workloadLines, models)` is the only function the reports
 * service needs: it validates every line, runs the fixed pipeline, aggregates
 * exact integer nano-USD totals and returns the shared USD contract.
 */

import { CostEngineError } from './errors.js';
import { MAX_REPORT_MONTHLY_USD } from './money.js';
import { analyzeLine, ENGINE_VERSION, normalizeEngineOptions } from './pipeline.js';
import { buildRecommendation } from './recommend.js';

export { CostEngineError };
export { analyzeLine, ENGINE_VERSION, normalizeEngineOptions } from './pipeline.js';
export { computeBaseline } from './baseline.js';
export { ROUTING_MATRIX, routingSharePercent } from './routingMatrix.js';
export {
  alternativeTarget,
  buildCatalogueIndex,
  chooseTierModel,
  findModel,
} from './catalogue.js';
export {
  nanoToUsd,
  percentOfNano,
  tokenCostNano,
  usdString,
} from './money.js';
export { aggregateLineResults, buildOptions, classifyThresholds } from './recommend.js';

/**
 * @typedef {import('./pipeline.js').WorkloadLine} WorkloadLine
 * @typedef {import('./catalogue.js').CatalogueSource} CatalogueSource
 */

/**
 * Analyze a workload and convert it to the report contract.
 *
 * @param {WorkloadLine[]} workloadLines 1..20 workload lines from the client
 * @param {CatalogueSource} models active priced catalogue
 * @param {{meterlineDiscountPercent?: number, disabledLevers?: string[]}} [options]
 * @returns {{
 *   currency: 'USD',
 *   engineVersion: string,
 *   pricingCheckedAt: string,
 *   baselineMonthlyCost: number,
 *   optimizedMonthlyCost: number,
 *   monthlySavings: number,
 *   annualSavings: number,
 *   savingsPercentage: number,
 *   meterlineDiscountPercent: number,
 *   disabledLevers: string[],
 *   levers: {routing:number,downgrade:number,caching:number,batch:number,meterline:number},
 *   options: Array<{lever:string,monthlySavings:number,eligible:boolean,reason:string}>,
 *   topOptions: Array<{lever:string,monthlySavings:number,eligible:boolean,reason:string}>,
 *   thresholds: {level:'high'|'limited'|'standard',highSavings:boolean,limitedOpportunity:boolean},
 *   lines: Array<{
 *     index:number, provider:string, modelId:string, displayName:string,
 *     baselineMonthlyCost:number, optimizedMonthlyCost:number, monthlySavings:number,
 *     levers:{routing:number,downgrade:number,caching:number,batch:number,meterline:number},
 *     eligibility:{routing:{eligible:boolean,reason:string},caching:{eligible:boolean,reason:string},batch:{eligible:boolean,reason:string}},
 *     alternativeModel:{modelId:string,displayName:string,monthlyCost:number}|null,
 *     assumptions:string[], explanation:string,
 *   }>,
 *   assumptions: string[],
 * }}
 * @throws {CostEngineError} `UNKNOWN_MODEL` (with `details.lineIndex`) or
 *   `INVALID_LINE` (with `details.lineIndex`/`details.field`)
 */
export function analyzeWorkloads(workloadLines, models, options = {}) {
  if (!Array.isArray(workloadLines)) {
    throw new CostEngineError(
      'INVALID_LINE',
      'workloadLines must be an array of workload lines.',
      { field: 'workloadLines' },
    );
  }
  if (workloadLines.length === 0) {
    throw new CostEngineError(
      'INVALID_LINE',
      'At least one workload line is required.',
      { field: 'workloadLines' },
    );
  }
  if (!Array.isArray(models) && !(models instanceof Map)) {
    throw new CostEngineError(
      'INVALID_LINE',
      'models must be an array or Map of catalogue entries.',
      { field: 'models' },
    );
  }

  const engineOptions = normalizeEngineOptions(options);
  const lineResults = workloadLines.map((line, index) =>
    analyzeLine(line, models, index, engineOptions),
  );
  const recommendation = buildRecommendation(lineResults, {
    disabledLevers: engineOptions.disabledLevers,
  });

  if (
    recommendation.baselineMonthlyCost > MAX_REPORT_MONTHLY_USD ||
    recommendation.optimizedMonthlyCost > MAX_REPORT_MONTHLY_USD
  ) {
    throw new CostEngineError(
      'COST_RANGE',
      `The estimated monthly spend exceeds TokenPilot's ` +
        `$${MAX_REPORT_MONTHLY_USD.toLocaleString('en-US')} reporting ceiling. ` +
        'Split the workload into smaller analyses.',
      { field: 'workloadLines' },
    );
  }

  return {
    currency: 'USD',
    engineVersion: ENGINE_VERSION,
    pricingCheckedAt: recommendation.pricingCheckedAt,
    baselineMonthlyCost: recommendation.baselineMonthlyCost,
    optimizedMonthlyCost: recommendation.optimizedMonthlyCost,
    monthlySavings: recommendation.monthlySavings,
    annualSavings: recommendation.annualSavings,
    savingsPercentage: recommendation.savingsPercentage,
    meterlineDiscountPercent: recommendation.meterlineDiscountPercent,
    disabledLevers: recommendation.disabledLevers,
    levers: recommendation.levers,
    options: recommendation.options,
    topOptions: recommendation.topOptions,
    thresholds: recommendation.thresholds,
    lines: recommendation.lines,
    assumptions: recommendation.assumptions,
  };
}
