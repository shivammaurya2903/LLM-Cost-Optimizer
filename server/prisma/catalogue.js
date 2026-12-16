/**
 * Documented model catalogue for the TokenPilot seed.
 *
 * Every price below was copied from the provider's official pricing page on
 * 2026-12-16 (see PRICING_SOURCES.md for URLs and caveats). Prices are USD per
 * 1M tokens. `cachedInputUsdPer1m` is only set where the provider documents a
 * cached-input rate. Batch discounts are set only where the provider documents
 * batch pricing (percent). Quality tiers (flagship/mid/small) are price-position
 * judgments, not vendor benchmarks — see MODEL_TIERS.md.
 */

export const PRICING_DATE_CHECKED = '2026-12-16';

const OPENAI_SOURCE = 'https://developers.openai.com/api/docs/pricing';
const ANTHROPIC_SOURCE = 'https://platform.claude.com/docs/en/about-claude/pricing';
const GOOGLE_SOURCE = 'https://aistudio.google.com/docs/pricing';
const MISTRAL_SOURCE = 'https://docs.mistral.ai/inference/pricing';
const DEEPSEEK_SOURCE = 'https://api-docs.deepseek.com/quick_start/pricing';
const TOGETHER_SOURCE = 'https://www.together.ai/pricing';

/** @typedef {'flagship'|'mid'|'small'} Tier */

/**
 * @typedef {Object} CatalogueEntry
 * @property {string} provider
 * @property {string} modelId
 * @property {string} displayName
 * @property {Tier} tier
 * @property {number|null} contextWindow
 * @property {string} qualityNotes
 * @property {string} evidenceUrl
 * @property {number} inputUsdPer1m
 * @property {number} outputUsdPer1m
 * @property {number|null} cachedInputUsdPer1m
 * @property {boolean} supportsCaching
 * @property {boolean} supportsBatch
 * @property {number} batchDiscountPercent
 * @property {string} sourceUrl
 */

/** @type {CatalogueEntry[]} */
export const CATALOGUE = [
  // ------------------------------------------------------------------ OpenAI
  {
    provider: 'openai',
    modelId: 'gpt-6.2-astra',
    displayName: 'GPT-6.2 Astra',
    tier: 'flagship',
    contextWindow: null,
    qualityNotes:
      'Highest list price in the OpenAI text line-up on the 2026-12-16 snapshot. Tier is a judgment, not a vendor benchmark.',
    evidenceUrl: OPENAI_SOURCE,
    inputUsdPer1m: 8,
    outputUsdPer1m: 40,
    cachedInputUsdPer1m: 0.4,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: OPENAI_SOURCE,
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    tier: 'mid',
    contextWindow: null,
    qualityNotes:
      'Mid price positioning ($2/$10 per 1M tokens) in the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: OPENAI_SOURCE,
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.1,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: OPENAI_SOURCE,
  },
  {
    provider: 'openai',
    modelId: 'gpt-6-luna',
    displayName: 'GPT-6 Luna',
    tier: 'small',
    contextWindow: null,
    qualityNotes:
      'Lowest-priced current OpenAI text model ($0.10/$0.50 per 1M tokens) on the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: OPENAI_SOURCE,
    inputUsdPer1m: 0.1,
    outputUsdPer1m: 0.5,
    cachedInputUsdPer1m: 0.01,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: OPENAI_SOURCE,
  },

  // --------------------------------------------------------------- Anthropic
  {
    provider: 'anthropic',
    modelId: 'claude-fable-5.2',
    displayName: 'Claude Fable 5.2',
    tier: 'flagship',
    contextWindow: null,
    qualityNotes:
      'Top-priced current Claude text model on the 2026-12-16 snapshot. Tier is a judgment, not a vendor benchmark.',
    evidenceUrl: ANTHROPIC_SOURCE,
    inputUsdPer1m: 8,
    outputUsdPer1m: 40,
    cachedInputUsdPer1m: 0.2,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: ANTHROPIC_SOURCE,
  },
  {
    provider: 'anthropic',
    modelId: 'claude-sonnet-5.5',
    displayName: 'Claude Sonnet 5.5',
    tier: 'mid',
    contextWindow: null,
    qualityNotes:
      'Mid price positioning ($2/$10 per 1M tokens) in the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: ANTHROPIC_SOURCE,
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.1,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: ANTHROPIC_SOURCE,
  },
  {
    provider: 'anthropic',
    modelId: 'claude-haiku-5.5',
    displayName: 'Claude Haiku 5.5 (≤100k-token prompts)',
    tier: 'small',
    contextWindow: null,
    qualityNotes:
      'Lowest-priced current Claude tier for prompts up to 100k tokens ($0.10/$0.50 per 1M tokens). Above 100k prompts the price is higher; this catalogue uses the ≤100k rate.',
    evidenceUrl: ANTHROPIC_SOURCE,
    inputUsdPer1m: 0.1,
    outputUsdPer1m: 0.5,
    cachedInputUsdPer1m: 0.01,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: ANTHROPIC_SOURCE,
  },

  // ------------------------------------------------------------------ Google
  {
    provider: 'google',
    modelId: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon',
    tier: 'flagship',
    contextWindow: null,
    qualityNotes:
      'Highest-priced Gemini 4 text model on the 2026-12-16 snapshot ($4/$20 per 1M tokens). Cached input is implicit-only. Tier is a judgment.',
    evidenceUrl: GOOGLE_SOURCE,
    inputUsdPer1m: 4,
    outputUsdPer1m: 20,
    cachedInputUsdPer1m: 0.2,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: GOOGLE_SOURCE,
  },
  {
    provider: 'google',
    modelId: 'gemini-3.1-pro-preview',
    displayName: 'Gemini 3.1 Pro',
    tier: 'mid',
    contextWindow: null,
    qualityNotes:
      'Mid price positioning ($2/$12 per 1M tokens for ≤200k-token prompts) in the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: GOOGLE_SOURCE,
    inputUsdPer1m: 2,
    outputUsdPer1m: 12,
    cachedInputUsdPer1m: 0.2,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: GOOGLE_SOURCE,
  },
  {
    provider: 'google',
    modelId: 'gemini-3.1-flash-lite',
    displayName: 'Gemini 3.1 Flash-Lite',
    tier: 'small',
    contextWindow: null,
    qualityNotes:
      'Low-priced Gemini tier ($0.25/$1.50 per 1M tokens) on the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: GOOGLE_SOURCE,
    inputUsdPer1m: 0.25,
    outputUsdPer1m: 1.5,
    cachedInputUsdPer1m: 0.025,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: GOOGLE_SOURCE,
  },

  // ----------------------------------------------------------------- Mistral
  {
    provider: 'mistral',
    modelId: 'mistral-large-4',
    displayName: 'Mistral Large 4',
    tier: 'flagship',
    contextWindow: null,
    qualityNotes:
      'Flagship-branded Mistral generalist model ($0.70/$2.10 per 1M tokens) on the 2026-12-16 snapshot; the only Mistral generalist row with a documented cached-input rate.',
    evidenceUrl: MISTRAL_SOURCE,
    inputUsdPer1m: 0.7,
    outputUsdPer1m: 2.1,
    cachedInputUsdPer1m: 0.07,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: MISTRAL_SOURCE,
  },
  {
    provider: 'mistral',
    modelId: 'magistral-small',
    displayName: 'Magistral Small',
    tier: 'mid',
    contextWindow: null,
    qualityNotes:
      'Mid price positioning ($0.50/$1.50 per 1M tokens) on the 2026-12-16 snapshot. No cached-input rate documented. Tier is a judgment.',
    evidenceUrl: MISTRAL_SOURCE,
    inputUsdPer1m: 0.5,
    outputUsdPer1m: 1.5,
    cachedInputUsdPer1m: null,
    supportsCaching: false,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: MISTRAL_SOURCE,
  },
  {
    provider: 'mistral',
    modelId: 'mistral-small-4',
    displayName: 'Mistral Small 4',
    tier: 'small',
    contextWindow: null,
    qualityNotes:
      'Low-priced Mistral generalist model ($0.15/$0.60 per 1M tokens) on the 2026-12-16 snapshot. No cached-input rate documented.',
    evidenceUrl: MISTRAL_SOURCE,
    inputUsdPer1m: 0.15,
    outputUsdPer1m: 0.6,
    cachedInputUsdPer1m: null,
    supportsCaching: false,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: MISTRAL_SOURCE,
  },

  // ---------------------------------------------------------------- DeepSeek
  {
    provider: 'deepseek',
    modelId: 'deepseek-v4-pro',
    displayName: 'DeepSeek V4 Pro',
    tier: 'flagship',
    contextWindow: null,
    qualityNotes:
      'Higher-priced DeepSeek text model on the 2026-12-16 snapshot. Catalogue uses peak (standard) rates; off-peak rates (half price) are not modeled. Tier is a judgment.',
    evidenceUrl: DEEPSEEK_SOURCE,
    inputUsdPer1m: 1.32,
    outputUsdPer1m: 3.96,
    cachedInputUsdPer1m: 0.044,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: DEEPSEEK_SOURCE,
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-flash',
    displayName: 'DeepSeek Flash',
    tier: 'mid',
    contextWindow: null,
    qualityNotes:
      'Lower-priced DeepSeek text model ($0.30/$1.20 per 1M tokens peak) on the 2026-12-16 snapshot; used as the mid/serving tier. No smaller DeepSeek tier is documented, so routing is ineligible for DeepSeek lines.',
    evidenceUrl: DEEPSEEK_SOURCE,
    inputUsdPer1m: 0.3,
    outputUsdPer1m: 1.2,
    cachedInputUsdPer1m: 0.006,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: DEEPSEEK_SOURCE,
  },

  // ---------------------------------------------------------------- Together
  {
    provider: 'together',
    modelId: 'kimi-k3.1-pro',
    displayName: 'Kimi K3.1 Pro (hosted open-weight)',
    tier: 'flagship',
    contextWindow: null,
    qualityNotes:
      'Highest-priced open-weight family model on the Together serverless list on the 2026-12-16 snapshot ($2.00/$10.00 per 1M tokens). Tier is a judgment.',
    evidenceUrl: TOGETHER_SOURCE,
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.2,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: TOGETHER_SOURCE,
  },
  {
    provider: 'together',
    modelId: 'glm-5.3',
    displayName: 'GLM-5.3 (hosted open-weight)',
    tier: 'mid',
    contextWindow: null,
    qualityNotes:
      'Open-weight GLM model at mid price positioning ($1.26/$3.96 per 1M tokens) on the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: TOGETHER_SOURCE,
    inputUsdPer1m: 1.26,
    outputUsdPer1m: 3.96,
    cachedInputUsdPer1m: 0.234,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: TOGETHER_SOURCE,
  },
  {
    provider: 'together',
    modelId: 'glm-5.3-flash',
    displayName: 'GLM-5.3 Flash (hosted open-weight)',
    tier: 'small',
    contextWindow: null,
    qualityNotes:
      'Open-weight GLM Flash model at low price positioning ($0.15/$0.50 per 1M tokens) on the 2026-12-16 snapshot. Tier is a judgment.',
    evidenceUrl: TOGETHER_SOURCE,
    inputUsdPer1m: 0.15,
    outputUsdPer1m: 0.5,
    cachedInputUsdPer1m: 0.03,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: TOGETHER_SOURCE,
  },
];

/** @type {Readonly<Record<string, string>>} */
export const PROVIDER_SOURCE_URLS = Object.freeze({
  openai: OPENAI_SOURCE,
  anthropic: ANTHROPIC_SOURCE,
  google: GOOGLE_SOURCE,
  mistral: MISTRAL_SOURCE,
  deepseek: DEEPSEEK_SOURCE,
  together: TOGETHER_SOURCE,
});
