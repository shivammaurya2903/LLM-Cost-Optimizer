import { randomBytes } from 'node:crypto';

import { ERROR_CODES } from '@tokenpilot/shared';

import { HttpError } from '../lib/httpError.js';
import { listActiveCatalogue, buildPricingSnapshot } from '../repositories/pricingRepository.js';
import { createReportWithLines, findReportByPublicId } from '../repositories/reportRepository.js';
import { analyzeWorkloads, CostEngineError } from './cost/index.js';
import { sanitizePublicReport } from './publicReport.js';

/**
 * @typedef {Object} CreateReportInput
 * @property {'manual'|'llm_confirmed'} intakeSource
 * @property {Array<{provider:string,modelId:string,requestsPerMonth:number,inputTokensPerRequest:number,outputTokensPerRequest:number,taskType:string,qualityRequirement:string,repeatedPrefixShare:number,batchEligibleShare:number}>} workloadLines
 */

/** @returns {string} 22-character unguessable public id */
function newPublicId() {
  return randomBytes(16).toString('base64url');
}

/** @param {number} value */
function decimal6(value) {
  return Number(value).toFixed(6);
}

/**
 * Creates a report: loads the active catalogue, runs the deterministic engine,
 * persists everything in one transaction and returns the privacy-safe snapshot.
 * @param {CreateReportInput} input
 */
export async function createReport(input) {
  const catalogue = await listActiveCatalogue();
  if (catalogue.length === 0) {
    throw new HttpError(
      503,
      ERROR_CODES.INTERNAL_ERROR,
      'The pricing catalogue is not available yet. Seed the database and try again.',
    );
  }

  /** @type {any} */
  let computation;
  try {
    computation = analyzeWorkloads(input.workloadLines, catalogue);
  } catch (error) {
    if (error instanceof CostEngineError) {
      const candidate = /** @type {any} */ (error);
      const lineIndex =
        Number.isInteger(candidate.lineIndex)
          ? candidate.lineIndex
          : Number.isInteger(candidate.details?.lineIndex)
            ? candidate.details.lineIndex
            : undefined;
      throw new HttpError(
        422,
        ERROR_CODES.VALIDATION_FAILED,
        'One or more workload lines cannot be priced with the current catalogue.',
        [
          {
            field: lineIndex === undefined ? 'workloadLines' : `workloadLines.${lineIndex}.modelId`,
            message: candidate.message || 'Unknown model or invalid line values.',
          },
        ],
      );
    }
    throw error;
  }

  const usedKeys = new Set(
    input.workloadLines.map((line) => `${line.provider}:${line.modelId}`),
  );
  // Store the full catalogue because routing/downgrade price models that were
  // not named in the input; a used-only snapshot cannot reproduce the levers.
  const catalogueCheckedAt =
    catalogue
      .map((model) => model.dateChecked)
      .filter(Boolean)
      .sort()
      .at(-1) ?? computation.pricingCheckedAt;
  const pricingSnapshot = buildPricingSnapshot(
    catalogue,
    catalogueCheckedAt,
    Array.from(usedKeys),
  );

  /** @type {any} */
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const report = await createReportWithLines({
        publicId: newPublicId(),
        intakeSource: input.intakeSource,
        baselineMonthlyCost: decimal6(computation.baselineMonthlyCost),
        optimizedMonthlyCost: decimal6(computation.optimizedMonthlyCost),
        monthlySavings: decimal6(computation.monthlySavings),
        annualSavings: decimal6(computation.annualSavings),
        savingsPercentage: decimal6(computation.savingsPercentage),
        meterlineDiscountPercent: decimal6(computation.meterlineDiscountPercent),
        pricingSnapshot: /** @type {Record<string, unknown>} */ (pricingSnapshot),
        resultsSnapshot: computation,
        lines: input.workloadLines.map((line, sortOrder) => ({ ...line, sortOrder })),
      });

      return {
        publicId: report.publicId,
        report: sanitizePublicReport(/** @type {any} */ (report)),
      };
    } catch (error) {
      // Extremely unlikely public-id collision: retry with a fresh id.
      if (/** @type {any} */ (error)?.code === 'P2002') {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

/**
 * Public, privacy-safe report lookup.
 * @param {string} publicId
 */
export async function getPublicReport(publicId) {
  const report = await findReportByPublicId(publicId);
  if (!report) {
    throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Report not found.');
  }
  return sanitizePublicReport(/** @type {any} */ (report));
}
