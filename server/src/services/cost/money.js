/**
 * Integer nano-USD (nUSD) money helpers for the cost engine (ADR-006).
 *
 * Prices arrive as USD per 1M tokens with at most six decimals. A price is
 * converted once to integer nano-USD per 1M tokens, then every component cost
 * is an integer number of nano-USD rounded half-up. Sums and differences of
 * these integers are exact, which lets the pipeline prove
 * `sum(lever contributions) === baseline - optimized` without floating-point
 * drift.
 *
 * 1 USD = 1,000,000,000 nUSD. 1 micro-USD (the output precision) = 1,000 nUSD.
 */

export const NANO_PER_USD = 1e9;
export const NANO_PER_MICRO_USD = 1e3;

/**
 * Hard safety ceilings for the double-based nano-USD pipeline.
 *
 * Every intermediate value must stay a safe integer. The ceilings are far above
 * real workloads but far below the point where IEEE-754 doubles lose precision:
 * - 200B tokens/month per line keeps `tokens × max price` below 2^53 nUSD.
 * - $1M/month per report keeps aggregated totals and their sum exactly
 *   representable, and fits the widened DECIMAL(18,6) columns.
 */
export const MAX_SAFE_NANO = Number.MAX_SAFE_INTEGER;
export const MAX_MONTHLY_TOKENS_PER_LINE = 200_000_000_000;
export const MAX_REPORT_MONTHLY_USD = 1_000_000;

/**
 * True when a nano-USD value is a non-negative safe integer.
 * @param {number} value
 * @returns {boolean}
 */
export function isSafeNano(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Coerce a value to a finite number without ever returning NaN/Infinity.
 * Numeric strings (for example database DECIMAL values serialised as strings)
 * and objects exposing a numeric `valueOf` are accepted.
 *
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
export function toFiniteNumber(value, fallback = 0) {
  try {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  } catch {
    // Number(Symbol) throws; treat any non-coercible value as absent.
    return fallback;
  }
}

/**
 * Half-up rounding for non-negative magnitudes.
 *
 * @param {number} value
 * @returns {number} integer, or 0 for non-finite input
 */
export function roundHalfUp(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.floor(value + 0.5);
}

/**
 * Convert a USD-per-1M-tokens price to integer nano-USD per 1M tokens.
 *
 * @param {number|string|null|undefined} usdPer1m
 * @returns {number} integer nUSD per 1M tokens, 0 when unusable
 */
export function usdToNanoPer1m(usdPer1m) {
  const price = toFiniteNumber(usdPer1m);
  if (price <= 0) return 0;
  return Math.round(price * NANO_PER_USD);
}

/**
 * Cost of a token volume at a per-1M-token USD price, in integer nano-USD.
 *
 * Multiplication order is deliberate (ADR-006): the price is rounded to
 * integer nUSD first, then `tokens / 1e6 * priceNanoPer1m` is rounded
 * half-up once. The result never contains NaN: unusable inputs yield 0.
 *
 * @param {number} tokens non-negative token count (may be fractional when a
 *   request share splits a workload line)
 * @param {number|string|null|undefined} usdPer1m USD per 1M tokens
 * @returns {number} integer nano-USD
 */
export function tokenCostNano(tokens, usdPer1m) {
  const tokenCount = toFiniteNumber(tokens);
  const priceNanoPer1m = usdToNanoPer1m(usdPer1m);
  if (tokenCount <= 0 || priceNanoPer1m <= 0) return 0;
  return roundHalfUp((tokenCount / 1e6) * priceNanoPer1m);
}

/**
 * A percentage of a nano-USD amount, rounded half-up to integer nano-USD.
 *
 * @param {number} nano non-negative nano-USD
 * @param {number} percent percentage (for example 20 for 20%)
 * @returns {number} integer nano-USD
 */
export function percentOfNano(nano, percent) {
  const base = toFiniteNumber(nano);
  const pct = toFiniteNumber(percent);
  if (base <= 0 || pct <= 0) return 0;
  return roundHalfUp((base * pct) / 100);
}

/**
 * Nano-USD to a USD number rounded half-up to six decimals (the storage and API
 * precision). Non-finite input becomes 0 and negative zero is normalised.
 *
 * @param {number} nano integer nano-USD
 * @returns {number} USD with at most six decimal places
 */
export function nanoToUsd(nano) {
  const value = toFiniteNumber(nano);
  if (value === 0) return 0;
  const usd = Math.round(value / NANO_PER_MICRO_USD) / 1e6;
  return Object.is(usd, -0) ? 0 : usd;
}

/**
 * Nano-USD to a fixed six-decimal USD string.
 *
 * @param {number} nano integer nano-USD
 * @returns {string} for example "1.234568"; never "NaN"
 */
export function usdString(nano) {
  return nanoToUsd(nano).toFixed(6);
}
