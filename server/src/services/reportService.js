import { randomBytes } from 'node:crypto';

import { ERROR_CODES, MAX_REPORT_EXPIRY_DAYS } from '@tokenpilot/shared';

import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { listActiveCatalogue, buildPricingSnapshot } from '../repositories/pricingRepository.js';
import {
  createReportWithLines,
  findReportByPublicId,
  updateReportLifecycle,
} from '../repositories/reportRepository.js';
import { analyzeWorkloads, CostEngineError } from './cost/index.js';
import { reportUnavailableReason, sanitizePublicReport } from './publicReport.js';

/**
 * @typedef {Object} CreateReportInput
 * @property {'manual'|'llm_confirmed'} intakeSource
 * @property {Array<{provider:string,modelId:string,requestsPerMonth:number,inputTokensPerRequest:number,outputTokensPerRequest:number,taskType:string,qualityRequirement:string,repeatedPrefixShare:number,batchEligibleShare:number}>} workloadLines
 * @property {number} [meterlineDiscountPercent]
 * @property {string[]} [disabledLevers]
 * @property {number} [expiresInDays]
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
    computation = analyzeWorkloads(input.workloadLines, catalogue, {
      meterlineDiscountPercent: input.meterlineDiscountPercent ?? env.METERLINE_DISCOUNT_PERCENT,
      disabledLevers: input.disabledLevers ?? [],
    });
  } catch (error) {
    if (error instanceof CostEngineError) {
      const candidate = /** @type {any} */ (error);
      const lineIndex =
        Number.isInteger(candidate.lineIndex)
          ? candidate.lineIndex
          : Number.isInteger(candidate.details?.lineIndex)
            ? candidate.details.lineIndex
            : undefined;
      let field =
        lineIndex === undefined ? 'workloadLines' : `workloadLines.${lineIndex}.modelId`;
      if (candidate.code === 'INVALID_OPTIONS') {
        field = candidate.details?.field || 'options';
      } else if (
        candidate.code === 'INVALID_LINE' &&
        lineIndex !== undefined &&
        candidate.details?.field
      ) {
        field = `workloadLines.${lineIndex}.${candidate.details.field}`;
      }
      throw new HttpError(
        422,
        ERROR_CODES.VALIDATION_FAILED,
        'One or more workload lines cannot be priced with the current catalogue.',
        [
          {
            field,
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
    {
      engineVersion: computation.engineVersion,
      meterlineDiscountPercent: computation.meterlineDiscountPercent,
      disabledLevers: computation.disabledLevers,
    },
  );

  const expiresAt = input.expiresInDays
    ? new Date(
        Date.now() + Math.min(input.expiresInDays, MAX_REPORT_EXPIRY_DAYS) * 86_400_000,
      )
    : null;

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
        expiresAt,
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
 * Public, privacy-safe report lookup. Revoked or expired links return 410 with
 * a generic message (no distinction leaked about the withdrawal reason).
 * @param {string} publicId
 * @param {{now?: Date}} [options]
 */
export async function getPublicReport(publicId, { now = new Date() } = {}) {
  const report = await findReportByPublicId(publicId);
  if (!report) {
    throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Report not found.');
  }
  if (reportUnavailableReason(report, now)) {
    throw new HttpError(
      410,
      ERROR_CODES.REPORT_UNAVAILABLE,
      'This report link is no longer available.',
    );
  }
  return sanitizePublicReport(/** @type {any} */ (report));
}

/**
 * @param {Record<string, any>|null|undefined} row
 */
function lifecycleResponse(row) {
  if (!row) return null;
  const expiresAt = row.expiresAt
    ? row.expiresAt instanceof Date
      ? row.expiresAt.toISOString()
      : String(row.expiresAt)
    : null;
  const revokedAt = row.revokedAt
    ? row.revokedAt instanceof Date
      ? row.revokedAt.toISOString()
      : String(row.revokedAt)
    : null;
  return { publicId: String(row.publicId), expiresAt, revokedAt };
}

/**
 * Revoke a public report link. The stored calculation remains intact.
 * @param {string} publicId
 * @param {Date} [now]
 */
export async function revokePublicReport(publicId, now = new Date()) {
  const row = await updateReportLifecycle(publicId, { revokedAt: now });
  if (!row) {
    throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Report not found.');
  }
  return lifecycleResponse(row);
}

/**
 * Restore a previously revoked public report link.
 * @param {string} publicId
 */
export async function restorePublicReport(publicId) {
  const row = await updateReportLifecycle(publicId, { revokedAt: null });
  if (!row) {
    throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Report not found.');
  }
  return lifecycleResponse(row);
}

/**
 * Set or renew an expiry for a public report link.
 * @param {string} publicId
 * @param {number} expiresInDays
 * @param {Date} [now]
 */
export async function setPublicReportExpiry(publicId, expiresInDays, now = new Date()) {
  const days = Math.min(Math.max(Math.trunc(expiresInDays), 1), MAX_REPORT_EXPIRY_DAYS);
  const row = await updateReportLifecycle(publicId, {
    expiresAt: new Date(now.getTime() + days * 86_400_000),
  });
  if (!row) {
    throw new HttpError(404, ERROR_CODES.NOT_FOUND, 'Report not found.');
  }
  return lifecycleResponse(row);
}
