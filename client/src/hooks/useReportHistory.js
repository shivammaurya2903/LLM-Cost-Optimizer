import { useSyncExternalStore } from 'react';

import { getReportsSnapshot, subscribeReports } from '../lib/reportHistory.js';

/**
 * Live view of the locally stored report summaries.
 * @returns {Array<Record<string, any>>}
 */
export function useReportHistory() {
  return useSyncExternalStore(subscribeReports, getReportsSnapshot, getReportsSnapshot);
}
