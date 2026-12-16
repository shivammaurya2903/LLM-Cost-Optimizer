import { useLocalStorage } from './useLocalStorage.js';
import { PREFERENCES_STORAGE_KEY, readPreferencesEnvelope } from '../lib/preferences.js';

/**
 * Editable workspace defaults for new workload lines.
 * @returns {[
 *   {defaultProvider: string, defaultQualityRequirement: string},
 *   (next: any) => void,
 *   () => void
 * ]}
 */
export function usePreferences() {
  const [value, setValue, clear] = useLocalStorage(
    PREFERENCES_STORAGE_KEY,
    {
      defaultProvider: 'openai',
      defaultQualityRequirement: 'balanced',
    },
    readPreferencesEnvelope,
  );
  return [value, setValue, clear];
}
