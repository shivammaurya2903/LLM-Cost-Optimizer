import { API_BASE } from './api.js';

/**
 * Canonical public share URL: the server-rendered `/r/:publicId` page. That page
 * carries per-report Open Graph/Twitter metadata and the dynamic preview image,
 * so copying it as the share link produces a real social preview. `API_BASE`
 * comes from VITE_API_URL (or legacy VITE_API_BASE_URL); local development
 * falls back to http://localhost:5000, while production uses the Render origin.
 * @param {string} publicId
 * @returns {string}
 */
export function serverReportUrl(publicId) {
  const id = encodeURIComponent(String(publicId ?? ''));
  const apiOrigin = (API_BASE || '').replace(/\/+$/, '');
  if (apiOrigin) return `${apiOrigin}/r/${id}`;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/r/${id}`;
  }
  return `/r/${id}`;
}

/**
 * Richer client-rendered view of the same public snapshot (charts + lead form).
 * It is linked as a secondary "interactive report" destination.
 * @param {string} publicId
 * @returns {string}
 */
export function interactiveReportUrl(publicId) {
  const id = encodeURIComponent(String(publicId ?? ''));
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/share/${id}`;
  }
  return `/share/${id}`;
}
