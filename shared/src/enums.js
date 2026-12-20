/**
 * Shared enums and constants for TokenPilot.
 * Kept framework-agnostic so both the API and the browser can import them.
 */

/** Supported LLM providers. */
export const PROVIDERS = /** @type {const} */ ([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'together',
]);

/** Human-readable provider names. */
export const PROVIDER_LABELS = Object.freeze({
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google Gemini',
  mistral: 'Mistral',
  deepseek: 'DeepSeek',
  together: 'Together AI (open-weight)',
});

/** Workload task types used to estimate routing eligibility. */
export const TASK_TYPES = /** @type {const} */ ([
  'classification',
  'extraction',
  'summarization',
  'support_chat',
  'content_generation',
  'code',
  'reasoning',
]);

/** Human-readable task type names. */
export const TASK_TYPE_LABELS = Object.freeze({
  classification: 'Classification',
  extraction: 'Extraction',
  summarization: 'Summarization',
  support_chat: 'Support chat',
  content_generation: 'Content generation',
  code: 'Code',
  reasoning: 'Reasoning',
});

/** How much quality a workload demands. Drives routing eligibility. */
export const QUALITY_REQUIREMENTS = /** @type {const} */ ([
  'highest',
  'high',
  'balanced',
  'cost_first',
]);

/** Human-readable quality requirement names. */
export const QUALITY_REQUIREMENT_LABELS = Object.freeze({
  highest: 'Highest quality required',
  high: 'High quality',
  balanced: 'Balanced',
  cost_first: 'Cost first',
});

/** Optional monthly spend bands captured with leads. */
export const MONTHLY_SPEND_BANDS = /** @type {const} */ ([
  'under_100',
  '100_500',
  '500_2000',
  '2000_10000',
  'over_10000',
]);

/** Human-readable spend band labels. */
export const MONTHLY_SPEND_BAND_LABELS = Object.freeze({
  under_100: 'Under $100 / month',
  '100_500': '$100 – $500 / month',
  '500_2000': '$500 – $2,000 / month',
  '2000_10000': '$2,000 – $10,000 / month',
  over_10000: 'Over $10,000 / month',
});

/** Where a lead originated. */
export const LEAD_SOURCES = /** @type {const} */ (['landing', 'dashboard', 'public_report', 'price_alerts']);

/** How the workload was entered. */
export const INTAKE_SOURCES = /** @type {const} */ (['manual', 'llm_confirmed']);

/** Model quality tiers used for routing and downgrade suggestions. */
export const MODEL_TIERS = /** @type {const} */ (['flagship', 'mid', 'small']);

/** Optimization levers supported by the deterministic pipeline. */
export const OPTIMIZATION_LEVERS = /** @type {const} */ ([
  'routing',
  'downgrade',
  'caching',
  'batch',
  'meterline',
]);

/** Capability constraints that can be required when routing a request. */
export const MODEL_MODALITIES = /** @type {const} */ (['text', 'image', 'audio', 'video']);

/** API error codes shared with the client for consistent UX. */
export const ERROR_CODES = Object.freeze({
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMITED: 'RATE_LIMITED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  ADMIN_NOT_CONFIGURED: 'ADMIN_NOT_CONFIGURED',
  REPORT_UNAVAILABLE: 'REPORT_UNAVAILABLE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  LLM_TIMEOUT: 'LLM_TIMEOUT',
  LLM_INVALID_RESPONSE: 'LLM_INVALID_RESPONSE',
  LLM_UPSTREAM_ERROR: 'LLM_UPSTREAM_ERROR',
  LLM_NOT_CONFIGURED: 'LLM_NOT_CONFIGURED',
  BUDGET_EXHAUSTED: 'BUDGET_EXHAUSTED',
  BUDGET_CHECK_FAILED: 'BUDGET_CHECK_FAILED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

/** Fixed product limits. Enforced server-side; mirrored by the client. */
export const LIMITS = Object.freeze({
  maxWorkloadLines: 20,
  maxRequestsPerMonth: 1_000_000_000,
  maxTokensPerRequest: 10_000_000,
  intakeTextMin: 20,
  intakeTextMax: 4_000,
  reportPayloadBytes: 100_000,
});

/**
 * Default Meterline committed-capacity scenario discount, in percent.
 * This is an assignment/product scenario assumption, never a provider-wide rate.
 * Deployments and individual analyses can override it (0 disables the lever).
 */
export const METERLINE_DISCOUNT_PERCENT = 20;

/** Maximum validity of a public report expiry, in days. */
export const MAX_REPORT_EXPIRY_DAYS = 3650;

/** Conservative freshness window for dated pricing snapshots, in days. */
export const PRICING_STALE_AFTER_DAYS = 30;
