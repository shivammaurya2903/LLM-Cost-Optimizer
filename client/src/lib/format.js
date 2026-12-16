/**
 * Formatting helpers shared by every surface. All money is USD, matching the
 * currency of the catalogue and report snapshots.
 */

/**
 * @param {number} value
 * @returns {string} compact token count, e.g. 12.4M
 */
export function formatTokenCount(value) {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

/**
 * @param {number} value
 * @returns {string} USD amount with fixed 2 decimals (or more for tiny amounts)
 */
export function formatUsd(value) {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '$0.00';
  if (value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Compact USD for chart axes and tight layouts, e.g. $4.8K.
 * @param {number} value
 * @returns {string}
 */
export function formatUsdCompact(value) {
  if (!Number.isFinite(value)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * @param {number} value percentage, already ×100 (e.g. 29.3)
 * @param {number} [digits]
 * @returns {string}
 */
export function formatPercent(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

/**
 * @param {number} value
 * @returns {string}
 */
export function formatNumber(value) {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US');
}

/**
 * @param {string|Date|null|undefined} value
 * @returns {string} e.g. "Dec 16, 2026"
 */
export function formatDate(value) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * @param {string|Date|null|undefined} value
 * @returns {string} e.g. "Dec 16, 2026, 4:32 PM"
 */
export function formatDateTime(value) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * @param {string} publicId
 * @returns {string} first 8 characters, safe for compact labels
 */
export function shortPublicId(publicId) {
  if (typeof publicId !== 'string' || publicId.length === 0) return '—';
  return publicId.slice(0, 8);
}
