import { useCallback, useEffect, useState } from 'react';
import { Check, RotateCcw, Trash2 } from 'lucide-react';

import {
  PROVIDERS,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_LABELS,
} from '@tokenpilot/shared/enums';

import { PageHeader } from '../../components/common/page-header.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '../../components/ui/dialog.jsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select.jsx';
import { API_BASE } from '../../lib/api.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { usePreferences } from '../../hooks/usePreferences.js';
import { useReportHistory } from '../../hooks/useReportHistory.js';
import { INTAKE_DRAFT_STORAGE_KEY } from '../../lib/intakeDraft.js';
import { clearReports, REPORTS_STORAGE_KEY } from '../../lib/reportHistory.js';
import { DRAFT_STORAGE_KEY } from '../../lib/workloadDraft.js';
import { formatDateTime, formatNumber } from '../../lib/format.js';

const INTAKE_TEXT_STORAGE_KEY = 'tokenpilot.intakeText.v1';
const API_ENDPOINT = API_BASE || 'same origin (/api)';

const ABOUT_ROWS = [
  {
    term: 'API endpoint',
    value: API_ENDPOINT,
    mono: true,
  },
  {
    term: 'Storage',
    value: 'Browser localStorage and sessionStorage. No account is required.',
  },
  {
    term: 'Pricing',
    value: 'Official provider pages, stored as dated snapshots. Each report keeps the prices it used.',
  },
  {
    term: 'Privacy',
    value:
      'No provider credentials are requested. Shared reports are privacy-safe snapshots without workload secrets.',
  },
  {
    term: 'Assumption',
    value:
      'The Meterline committed-capacity discount is a configurable scenario assumption (default 20%), not a provider price.',
  },
];

/**
 * @param {'local'|'session'} kind
 * @returns {Storage|null}
 */
function getStorage(kind) {
  try {
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Reads a storage entry without assuming it is valid JSON or has a known shape.
 * @param {'local'|'session'} kind
 * @param {string} key
 * @returns {{exists: boolean, savedAt: string|null, detail: string|null, unavailable: boolean}}
 */
function readEntry(kind, key) {
  const storage = getStorage(kind);
  if (!storage) {
    return { exists: false, savedAt: null, detail: null, unavailable: true };
  }

  try {
    const raw = storage.getItem(key);
    if (!raw) {
      return { exists: false, savedAt: null, detail: null, unavailable: false };
    }

    /** @type {any} */
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw;
    }

    let savedAt = null;
    let detail = 'Saved data';

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      if (typeof parsed.savedAt === 'string') savedAt = parsed.savedAt;
      if (Array.isArray(parsed.value)) {
        const count = parsed.value.length;
        detail = `${formatNumber(count)} workload ${count === 1 ? 'line' : 'lines'}`;
      } else if (typeof parsed.value === 'string') {
        detail = `${formatNumber(parsed.value.trim().length)} characters`;
      } else if (parsed.draft && Array.isArray(parsed.draft.workloads)) {
        const count = parsed.draft.workloads.length;
        detail = `${formatNumber(count)} workload ${count === 1 ? 'line' : 'lines'}`;
      }
    } else if (typeof parsed === 'string') {
      detail = `${formatNumber(parsed.trim().length)} characters`;
    }

    return { exists: true, savedAt, detail, unavailable: false };
  } catch {
    return { exists: false, savedAt: null, detail: null, unavailable: true };
  }
}

function readLocalEntries() {
  return {
    workload: readEntry('local', DRAFT_STORAGE_KEY),
    intakeText: readEntry('local', INTAKE_TEXT_STORAGE_KEY),
    review: readEntry('session', INTAKE_DRAFT_STORAGE_KEY),
  };
}

/**
 * @param {{
 *   label: string,
 *   storageLabel: string,
 *   storageKey: string,
 *   entry: {exists: boolean, savedAt: string|null, detail: string|null, unavailable: boolean},
 *   cleared: boolean,
 *   onClear: () => void
 * }} props
 */
function LocalDataRow({ label, storageLabel, storageKey, entry, cleared, onClear }) {
  let status = 'Empty';
  if (entry.unavailable) status = 'Storage unavailable in this browser';
  else if (entry.exists) {
    status = entry.detail ?? 'Saved data';
    if (entry.savedAt && !Number.isNaN(Date.parse(entry.savedAt))) {
      status += ` · Saved ${formatDateTime(entry.savedAt)}`;
    }
  }

  return (
    <div className="flex flex-col gap-3 border-b border-border py-4 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <code className="break-all font-mono text-[11px] text-subtle-foreground">
            {storageLabel} · {storageKey}
          </code>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {status}
          {cleared ? <span className="ml-2 font-medium text-success">Cleared</span> : null}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start sm:self-auto"
        onClick={onClear}
        disabled={!entry.exists || entry.unavailable}
        aria-label={`Clear ${label.toLowerCase()}`}
      >
        Clear
      </Button>
    </div>
  );
}

export default function SettingsPage() {
  useDocumentTitle('Settings');
  const [prefs, setPrefs, clearPrefs] = usePreferences();
  const history = useReportHistory();
  const [entries, setEntries] = useState(readLocalEntries);
  const [feedback, setFeedback] = useState(/** @type {string|null} */ (null));
  const [pageMessage, setPageMessage] = useState('');
  const [clearOpen, setClearOpen] = useState(false);

  const refresh = useCallback(() => {
    setEntries(readLocalEntries());
  }, []);

  useEffect(() => {
    refresh();
    const handleStorage = () => refresh();
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleStorage);
    };
  }, [refresh]);

  useEffect(() => {
    if (!feedback) return undefined;
    const timer = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  /**
   * @param {'workload'|'intakeText'|'review'} name
   */
  function clearEntry(name) {
    try {
      if (name === 'review') {
        window.sessionStorage.removeItem(INTAKE_DRAFT_STORAGE_KEY);
      } else if (name === 'intakeText') {
        window.localStorage.removeItem(INTAKE_TEXT_STORAGE_KEY);
      } else {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      }
    } catch {
      // Storage can be disabled; the status row reports it instead of failing the page.
    }
    refresh();
    setFeedback(name);
    setPageMessage('');
  }

  function clearReportHistory() {
    clearReports();
    setFeedback('reports');
    setPageMessage('');
  }

  function clearAllLocalData() {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      window.localStorage.removeItem(INTAKE_TEXT_STORAGE_KEY);
    } catch {
      // Storage can be disabled or full; keep going so the history still clears.
    }
    try {
      window.sessionStorage.removeItem(INTAKE_DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    clearReports();
    refresh();
    setFeedback(null);
    setClearOpen(false);
    setPageMessage('Local drafts and history cleared.');
  }

  const reportCount = history.length;
  const reportEntry = {
    exists: reportCount > 0,
    savedAt: reportCount > 0 ? (history[0]?.viewedAt ?? history[0]?.createdAt ?? null) : null,
    detail:
      reportCount > 0
        ? `${formatNumber(reportCount)} saved ${reportCount === 1 ? 'report' : 'reports'}`
        : null,
    unavailable: false,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Workspace settings"
        description="Preferences and local data for this browser. No account or provider credentials are involved."
      />

      <p className="sr-only" role="status" aria-live="polite">
        {pageMessage}
      </p>

      {pageMessage ? (
        <p className="rounded-lg border border-success-border bg-success-soft px-4 py-3 text-sm font-medium text-success">
          {pageMessage}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>New analysis defaults</CardTitle>
          <CardDescription>
            Applied when you add a workload line. You can change any line after it is added.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="default-provider"
                className="block text-sm font-medium text-foreground"
              >
                Default provider
              </label>
              <Select
                value={prefs.defaultProvider}
                onValueChange={(value) =>
                  setPrefs((previous) => ({ ...previous, defaultProvider: value }))
                }
              >
                <SelectTrigger id="default-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((id) => (
                    <SelectItem key={id} value={id}>
                      {PROVIDER_LABELS[id] ?? id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs leading-5 text-muted-foreground">
                New workload lines start with this provider.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="default-quality" className="block text-sm font-medium text-foreground">
                Default quality requirement
              </label>
              <Select
                value={prefs.defaultQualityRequirement}
                onValueChange={(value) =>
                  setPrefs((previous) => ({ ...previous, defaultQualityRequirement: value }))
                }
              >
                <SelectTrigger id="default-quality">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUALITY_REQUIREMENTS.map((id) => (
                    <SelectItem key={id} value={id}>
                      {QUALITY_REQUIREMENT_LABELS[id] ?? id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs leading-5 text-muted-foreground">
                Drives which routing and downgrade heuristics apply.
              </p>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex-col items-start gap-3 sm:flex-row sm:items-center">
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            Saved automatically in this browser
          </p>
          <Button type="button" variant="outline" size="sm" onClick={clearPrefs}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restore defaults
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Local data</CardTitle>
          <CardDescription>
            Drafts live only in this browser. Clearing them does not delete public reports or change
            your preferences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border">
            <LocalDataRow
              label="Workload draft"
              storageLabel="localStorage"
              storageKey={DRAFT_STORAGE_KEY}
              entry={entries.workload}
              cleared={feedback === 'workload'}
              onClear={() => clearEntry('workload')}
            />
            <LocalDataRow
              label="Plain-English text"
              storageLabel="localStorage"
              storageKey={INTAKE_TEXT_STORAGE_KEY}
              entry={entries.intakeText}
              cleared={feedback === 'intakeText'}
              onClear={() => clearEntry('intakeText')}
            />
            <LocalDataRow
              label="Review draft"
              storageLabel="sessionStorage"
              storageKey={INTAKE_DRAFT_STORAGE_KEY}
              entry={entries.review}
              cleared={feedback === 'review'}
              onClear={() => clearEntry('review')}
            />
            <LocalDataRow
              label="Saved report history"
              storageLabel="localStorage"
              storageKey={REPORTS_STORAGE_KEY}
              entry={reportEntry}
              cleared={feedback === 'reports'}
              onClear={clearReportHistory}
            />
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-muted-foreground">
              Public report links remain available after local data is cleared.
            </p>
            <Button
              type="button"
              variant="outline"
              className="border-danger-border text-danger hover:bg-danger-soft hover:text-danger"
              onClick={() => setClearOpen(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear all local data
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
          <CardDescription>How this workspace is wired and what it assumes.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border">
            {ABOUT_ROWS.map((row) => (
              <div
                key={row.term}
                className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4"
              >
                <dt className="text-sm text-muted-foreground">{row.term}</dt>
                <dd
                  className={
                    row.mono
                      ? 'break-all font-mono text-xs leading-5 text-foreground'
                      : 'text-sm leading-6 text-foreground'
                  }
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogTitle>Clear all local data?</DialogTitle>
          <DialogDescription>
            This removes the workload draft, plain-English text, review draft and saved report
            history from this browser. Public report links keep working. Your analysis defaults are
            not changed.
          </DialogDescription>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={clearAllLocalData}>
              Clear local data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
