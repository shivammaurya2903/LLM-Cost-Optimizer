import { useCallback, useEffect, useState } from 'react';

import { api } from '../lib/api.js';

/**
 * Loads one privacy-safe report snapshot by public id and exposes explicit
 * loading / ready / not_found / error states with a retry.
 * @param {string|undefined} publicId
 * @returns {{
 *   status: 'loading'|'ready'|'not_found'|'error',
 *   report: Record<string, any>|null,
 *   error: string,
 *   retry: () => void
 * }}
 */
export function useReport(publicId) {
  const [state, setState] = useState({
    status: /** @type {'loading'|'ready'|'not_found'|'error'} */ ('loading'),
    report: /** @type {Record<string, any>|null} */ (null),
    error: '',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', report: null, error: '' });

    if (!publicId) {
      setState({ status: 'not_found', report: null, error: '' });
      return undefined;
    }

    api
      .getReport(publicId)
      .then((data) => {
        if (!active) return;
        if (!data || !data.report || typeof data.report !== 'object') {
          setState({
            status: 'error',
            report: null,
            error: 'The server returned an unexpected report payload.',
          });
          return;
        }
        setState({ status: 'ready', report: data.report, error: '' });
      })
      .catch((error) => {
        if (!active) return;
        const notFound = error && error.code === 'NOT_FOUND';
        setState({
          status: notFound ? 'not_found' : 'error',
          report: null,
          error: error instanceof Error ? error.message : 'Could not load the report.',
        });
      });

    return () => {
      active = false;
    };
  }, [publicId, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, retry };
}
