import { PROVIDERS, QUALITY_REQUIREMENTS } from '@tokenpilot/shared/enums';

export const PREFERENCES_STORAGE_KEY = 'tokenpilot.preferences.v1';

export const DEFAULT_PREFERENCES = Object.freeze({
  defaultProvider: 'openai',
  defaultQualityRequirement: 'balanced',
});

/**
 * Validates a stored preferences envelope. Unknown values fall back to the
 * defaults rather than reaching the form.
 * @param {unknown} parsed
 * @returns {{defaultProvider: string, defaultQualityRequirement: string}|null}
 */
export function readPreferencesEnvelope(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  const envelope = /** @type {{ version?: unknown, value?: unknown }} */ (parsed);
  if (envelope.version !== 1 || !envelope.value || typeof envelope.value !== 'object') return null;
  const value = /** @type {Record<string, unknown>} */ (envelope.value);
  return {
    defaultProvider: PROVIDERS.includes(/** @type {any} */ (value.defaultProvider))
      ? String(value.defaultProvider)
      : DEFAULT_PREFERENCES.defaultProvider,
    defaultQualityRequirement: QUALITY_REQUIREMENTS.includes(
      /** @type {any} */ (value.defaultQualityRequirement),
    )
      ? String(value.defaultQualityRequirement)
      : DEFAULT_PREFERENCES.defaultQualityRequirement,
  };
}

/**
 * Synchronous read used when a new workload line is created.
 * @returns {{defaultProvider: string, defaultQualityRequirement: string}}
 */
export function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return readPreferencesEnvelope(JSON.parse(raw)) ?? { ...DEFAULT_PREFERENCES };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}
