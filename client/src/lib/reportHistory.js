/**
 * Local report history.
 *
 * There is no account system and no "list reports" endpoint, so the workspace
 * remembers analyses in this browser only. Entries are privacy-safe summaries of
 * the public report snapshot (already stripped of anything sensitive server-side),
 * used for the overview and reports list. The canonical report itself always
 * lives at GET /api/reports/:publicId and /r/:publicId.
 */

export const REPORTS_STORAGE_KEY = 'tokenpilot.reports.v1';
const VERSION = 1;
const MAX_ENTRIES = 25;

const PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]{16,32}$/;
const LEVER_KEYS = ['routing', 'downgrade', 'caching', 'batch', 'meterline'];

/** @type {Array<Record<string, any>>|null} */
let snapshot = null;
const listeners = new Set();
let storageBound = false;

/** @returns {Array<Record<string, any>>} */
function readAll() {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== VERSION) return [];
    if (!Array.isArray(parsed.value)) return [];
    return parsed.value.filter(isSummary).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

/** @param {unknown} entry */
function isSummary(entry) {
  if (!entry || typeof entry !== 'object') return false;
  const item = /** @type {Record<string, unknown>} */ (entry);
  return (
    typeof item.publicId === 'string' &&
    PUBLIC_ID_PATTERN.test(item.publicId) &&
    typeof item.createdAt === 'string' &&
    Number.isFinite(Number(item.monthlySavings)) &&
    Number.isFinite(Number(item.baselineMonthlyCost))
  );
}

function persist(next) {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify({ version: VERSION, value: next }));
  } catch {
    // History is a convenience; a full or disabled store must not break a flow.
  }
}

function notify() {
  for (const listener of listeners) listener();
}

/**
 * Current local history, newest first.
 * @returns {Array<Record<string, any>>}
 */
export function getReportsSnapshot() {
  if (snapshot === null) snapshot = readAll();
  return snapshot;
}

/**
 * @param {() => void} listener
 * @returns {() => void}
 */
export function subscribeReports(listener) {
  if (!storageBound && typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === REPORTS_STORAGE_KEY) {
        snapshot = readAll();
        notify();
      }
    });
    storageBound = true;
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * @param {Record<string, any>} report sanitized public report (GET /api/reports/:id)
 * @param {'manual'|'llm_confirmed'} [intakeSource]
 * @returns {Record<string, any>|null}
 */
export function summarizeReport(report, intakeSource = 'manual') {
  if (!report || typeof report !== 'object') return null;
  const publicId = String(report.publicId ?? '');
  if (!PUBLIC_ID_PATTERN.test(publicId)) return null;

  const lines = Array.isArray(report.lines) ? report.lines : [];
  const models = [];
  for (const line of lines) {
    const name = typeof line?.displayName === 'string' ? line.displayName : '';
    if (name && !models.includes(name)) models.push(name);
  }

  const levers = report.levers && typeof report.levers === 'object' ? report.levers : {};
  return {
    publicId,
    createdAt:
      typeof report.createdAt === 'string' && report.createdAt
        ? report.createdAt
        : new Date().toISOString(),
    baselineMonthlyCost: Number(report.baselineMonthlyCost) || 0,
    optimizedMonthlyCost: Number(report.optimizedMonthlyCost) || 0,
    monthlySavings: Number(report.monthlySavings) || 0,
    annualSavings: Number(report.annualSavings) || 0,
    savingsPercentage: Number(report.savingsPercentage) || 0,
    levers: Object.fromEntries(LEVER_KEYS.map((key) => [key, Number(levers[key]) || 0])),
    lineCount: lines.length,
    models: models.slice(0, 6),
    intakeSource,
    viewedAt: new Date().toISOString(),
  };
}

/**
 * Records or refreshes a report summary. Called after creating a report and when
 * opening one, so the local list always reflects what this browser has seen.
 * @param {Record<string, any>} report
 * @param {'manual'|'llm_confirmed'} [intakeSource]
 * @returns {Record<string, any>|null}
 */
export function recordReport(report, intakeSource = 'manual') {
  const summary = summarizeReport(report, intakeSource);
  if (!summary) return null;
  const existing = getReportsSnapshot().find((entry) => entry.publicId === summary.publicId);
  const next = [
    { ...summary, intakeSource: existing?.intakeSource ?? summary.intakeSource },
    ...getReportsSnapshot().filter((entry) => entry.publicId !== summary.publicId),
  ].slice(0, MAX_ENTRIES);
  snapshot = next;
  persist(next);
  notify();
  return summary;
}

/**
 * @param {string} publicId
 */
export function removeReport(publicId) {
  const next = getReportsSnapshot().filter((entry) => entry.publicId !== publicId);
  snapshot = next;
  persist(next);
  notify();
}

/** Removes every locally stored summary. Reports themselves stay available by link. */
export function clearReports() {
  snapshot = [];
  try {
    localStorage.removeItem(REPORTS_STORAGE_KEY);
  } catch {
    // ignore
  }
  notify();
}
