import { z } from 'zod';

import {
  INTAKE_SOURCES,
  LEAD_SOURCES,
  LIMITS,
  MONTHLY_SPEND_BANDS,
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
} from './enums.js';

/** Share of requests/tokens expressed as a fraction between 0 and 1. */
export const shareSchema = z.number().min(0).max(1);

const requestsPerMonthSchema = z
  .number()
  .int()
  .min(0)
  .max(LIMITS.maxRequestsPerMonth);

const tokensPerRequestSchema = z
  .number()
  .int()
  .min(0)
  .max(LIMITS.maxTokensPerRequest);

/**
 * One workload line exactly as the server accepts it from a client.
 * Only the nine required fields; source/derived metadata is set server-side.
 */
export const workloadLineInputSchema = z
  .object({
    provider: z.enum(PROVIDERS),
    modelId: z.string().trim().min(1).max(64),
    requestsPerMonth: requestsPerMonthSchema,
    inputTokensPerRequest: tokensPerRequestSchema,
    outputTokensPerRequest: tokensPerRequestSchema,
    taskType: z.enum(TASK_TYPES),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixShare: shareSchema,
    batchEligibleShare: shareSchema,
  })
  .strict();

/** Request body for creating a report. */
export const createReportSchema = z
  .object({
    intakeSource: z.enum(INTAKE_SOURCES).optional().default('manual'),
    workloadLines: z
      .array(workloadLineInputSchema)
      .min(1)
      .max(LIMITS.maxWorkloadLines),
  })
  .strict();

/** Request body for the plain-English intake. */
export const intakeRequestSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(LIMITS.intakeTextMin)
      .max(LIMITS.intakeTextMax),
  })
  .strict();

/**
 * Optional free-text field that normalizes an empty string to undefined.
 * @param {number} max
 */
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === '' ? undefined : value));

/** Request body for lead capture. All fields except email are optional. */
export const leadInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    company: optionalText(200),
    role: optionalText(100),
    monthlySpendBand: z.enum(MONTHLY_SPEND_BANDS).optional(),
    reportPublicId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{16,32}$/)
      .optional(),
    source: z.enum(LEAD_SOURCES).optional().default('dashboard'),
  })
  .strict();

/** Public IDs are generated from 16 random bytes, base64url-encoded. */
export const publicIdSchema = z.string().trim().regex(/^[A-Za-z0-9_-]{16,32}$/);

const inferredFieldMetaSchema = z
  .object({
    inferred: z.boolean(),
    confidence: z.number().min(0).max(1).optional(),
    reason: z.string().max(500).optional(),
  })
  .strict();

/**
 * One extracted workload line from the LLM. Every unknown numeric/enum value is
 * allowed to be null: the model must never invent usage figures.
 */
export const intakeDraftLineSchema = z
  .object({
    provider: z.enum(PROVIDERS).nullable(),
    modelId: z.string().trim().max(64).nullable(),
    requestsPerMonth: z
      .number()
      .int()
      .min(0)
      .max(LIMITS.maxRequestsPerMonth)
      .nullable(),
    inputTokensPerRequest: z
      .number()
      .int()
      .min(0)
      .max(LIMITS.maxTokensPerRequest)
      .nullable(),
    outputTokensPerRequest: z
      .number()
      .int()
      .min(0)
      .max(LIMITS.maxTokensPerRequest)
      .nullable(),
    taskType: z.enum(TASK_TYPES).nullable(),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS).nullable(),
    repeatedPrefixShare: z.number().min(0).max(1).nullable(),
    batchEligibleShare: z.number().min(0).max(1).nullable(),
    fieldMeta: z.record(z.string(), inferredFieldMetaSchema).optional(),
    assumptions: z.array(z.string().max(500)).max(10).optional(),
  })
  .strict();

/** Strict contract for the LLM's JSON response. */
export const intakeDraftSchema = z
  .object({
    workloads: z.array(intakeDraftLineSchema).max(LIMITS.maxWorkloadLines),
    summary: z.string().max(1_000).optional(),
    followUpQuestions: z.array(z.string().max(300)).max(10).optional(),
    warnings: z.array(z.string().max(500)).max(10).optional(),
  })
  .strict();

/** Required fields of an intake line used by the review screen. */
export const INTAKE_REQUIRED_FIELDS = Object.freeze([
  'provider',
  'modelId',
  'requestsPerMonth',
  'inputTokensPerRequest',
  'outputTokensPerRequest',
  'taskType',
  'qualityRequirement',
  'repeatedPrefixShare',
  'batchEligibleShare',
]);
