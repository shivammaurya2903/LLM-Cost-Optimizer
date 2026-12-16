import { useCallback, useEffect, useState } from 'react';

import { api } from '../lib/api.js';

/**
 * Loads the active pricing catalogue from the API.
 * @returns {{
 *   status: 'loading'|'ready'|'error',
 *   models: import('../lib/api.js').PricingModel[],
 *   error: string|null,
 *   reload: () => void
 * }}
 */
export function usePricing() {
  const [state, setState] = useState({
    status: /** @type {'loading'|'ready'|'error'} */ ('loading'),
    models: /** @type {import('../lib/api.js').PricingModel[]} */ ([]),
    error: null,
  });

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const data = await api.getPricing();
      setState({ status: 'ready', models: data.models ?? [], error: null });
    } catch (error) {
      setState({
        status: 'error',
        models: [],
        error: error instanceof Error ? error.message : 'Could not load pricing.',
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
