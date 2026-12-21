import { useCallback, useEffect, useState } from 'react';

import { toFiniteNumber } from '@tokenpilot/shared/coerce';

import { api } from '../lib/api.js';

/**
 * Loads the active pricing catalogue (with freshness metadata) from the API.
 * @returns {{
 *   status: 'loading'|'ready'|'error',
 *   models: import('../lib/api.js').PricingModel[],
 *   freshness: {status: string, freshCount: number, staleCount: number, unknownCount: number, staleAfterDays: number, verifiedCount?: number}|null,
 *   meterlineDiscountPercent: number|null,
 *   error: string|null,
 *   reload: () => void
 * }}
 */
export function usePricing() {
  const [state, setState] = useState({
    status: /** @type {'loading'|'ready'|'error'} */ ('loading'),
    models: /** @type {import('../lib/api.js').PricingModel[]} */ ([]),
    freshness: /** @type {{status: string, freshCount: number, staleCount: number, unknownCount: number, staleAfterDays: number, verifiedCount?: number}|null} */ (null),
    meterlineDiscountPercent: /** @type {number|null} */ (null),
    error: null,
  });

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const data = await api.getPricing();
      const discount = toFiniteNumber(data.meterlineDiscountPercent, Number.NaN);
      setState({
        status: 'ready',
        models: data.models ?? [],
        freshness: data.freshness ?? null,
        meterlineDiscountPercent: Number.isFinite(discount) ? discount : null,
        error: null,
      });
    } catch (error) {
      setState({
        status: 'error',
        models: [],
        freshness: null,
        meterlineDiscountPercent: null,
        error: error instanceof Error ? error.message : 'Could not load pricing.',
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
