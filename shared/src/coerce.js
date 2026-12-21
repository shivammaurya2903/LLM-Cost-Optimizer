/**
 * Shared coercions for values that cross the database/API boundary.
 *
 * PostgreSQL/Prisma can represent numeric values as DECIMAL strings or BigInt
 * and legacy rows may contain 1/0 flags. These helpers keep calculations and
 * API projections finite and boolean without ever returning NaN.
 */

/**
 * Coerce a value to a finite number, returning `fallback` for unusable input.
 * Accepts numbers, numeric strings (including Prisma DECIMAL strings), BigInt,
 * and objects exposing `toNumber()` or a numeric `valueOf()`.
 *
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
export function toFiniteNumber(value, fallback = 0) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'bigint') {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
  }
  if (typeof value === 'string') {
    const text = value.trim();
    if (text === '') return fallback;
    const numeric = Number(text);
    return Number.isFinite(numeric) ? numeric : fallback;
  }
  if (typeof value === 'object' && value !== null) {
    try {
      const decimal = /** @type {{ toNumber?: () => number }} */ (value);
      const numeric = Number(
        typeof decimal.toNumber === 'function' ? decimal.toNumber() : value,
      );
      return Number.isFinite(numeric) ? numeric : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Normalize database/JSON flags (boolean, 1/0, or "true"/"false" strings) into
 * a real boolean. Unknown values return `fallback` (which may be null when
 * callers need to distinguish "not documented" from false).
 *
 * @param {unknown} value
 * @param {boolean|null} [fallback]
 * @returns {boolean|null}
 */
export function toBooleanFlag(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
    return fallback;
  }
  if (typeof value === 'bigint') {
    if (value === 1n) return true;
    if (value === 0n) return false;
    return fallback;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') {
      return true;
    }
    if (
      normalized === 'false' ||
      normalized === '0' ||
      normalized === 'no' ||
      normalized === 'off' ||
      normalized === ''
    ) {
      return false;
    }
  }
  return fallback;
}
