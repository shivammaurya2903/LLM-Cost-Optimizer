import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Copy, FileText, Trash2 } from 'lucide-react';

import { EmptyState } from '../../components/common/empty-state.jsx';
import { PageHeader } from '../../components/common/page-header.jsx';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useReportHistory } from '../../hooks/useReportHistory.js';
import { clearReports, removeReport } from '../../lib/reportHistory.js';
import { formatDate, formatPercent, formatUsd, shortPublicId } from '../../lib/format.js';
import { serverReportUrl } from '../../lib/reportLinks.js';

/**
 * @param {{ source: 'manual'|'llm_confirmed' }} props
 */
function IntakeBadge({ source }) {
  if (source === 'llm_confirmed') {
    return <Badge variant="primary">Plain English</Badge>;
  }
  return <Badge variant="outline">Manual</Badge>;
}

/**
 * @param {Record<string, any>} entry
 * @returns {string}
 */
function reportModelNames(entry) {
  return Array.isArray(entry.models) ? entry.models.join(' · ') : '';
}

/**
 * @param {{
 *   entry: Record<string, any>,
 *   copiedId: string|null,
 *   onCopy: (entry: Record<string, any>) => void,
 *   onDelete: (entry: Record<string, any>) => void
 * }} props
 */
function ReportActions({ entry, copiedId, onCopy, onDelete }) {
  const isCopied = copiedId === entry.publicId;
  const shortId = shortPublicId(entry.publicId);

  return (
    <div className="flex items-center justify-end gap-1">
      <Button asChild variant="ghost" size="sm" className="h-8 w-8 p-0">
        <Link to={`/report/${entry.publicId}`} aria-label={`Open report ${shortId}`}>
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0"
        onClick={() => onCopy(entry)}
        aria-label={
          isCopied ? `Copied public link for report ${shortId}` : `Copy public link for report ${shortId}`
        }
      >
        {isCopied ? (
          <Check className="h-4 w-4 text-success" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0 text-danger hover:bg-danger-soft hover:text-danger"
        onClick={() => onDelete(entry)}
        aria-label={`Delete report ${shortId}`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

export default function ReportsPage() {
  useDocumentTitle('Saved reports');
  const reports = useReportHistory();
  const [copiedId, setCopiedId] = useState(/** @type {string|null} */ (null));
  const [copyError, setCopyError] = useState(
    /** @type {{url: string, publicId: string}|null} */ (null),
  );
  const [deleteTarget, setDeleteTarget] = useState(/** @type {Record<string, any>|null} */ (null));
  const [clearOpen, setClearOpen] = useState(false);

  useEffect(() => {
    if (!copiedId) return undefined;
    const timer = window.setTimeout(() => setCopiedId(null), 2500);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  /**
   * @param {Record<string, any>} entry
   */
  async function handleCopy(entry) {
    const url = serverReportUrl(entry.publicId);
    setCopyError(null);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(url);
      setCopiedId(entry.publicId);
    } catch {
      setCopiedId(null);
      setCopyError({ url, publicId: entry.publicId });
    }
  }

  /**
   * @param {Record<string, any>} entry
   */
  function handleDelete(entry) {
    removeReport(entry.publicId);
    setDeleteTarget(null);
    setCopyError(null);
    if (copiedId === entry.publicId) setCopiedId(null);
  }

  function handleClearAll() {
    clearReports();
    setClearOpen(false);
    setCopiedId(null);
    setCopyError(null);
  }

  const deleteShortId = deleteTarget ? shortPublicId(deleteTarget.publicId) : '';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reports"
        title="Saved reports"
        description="Analyses are stored in this browser only. Public links remain available to anyone who has them."
      />

      <span className="sr-only" role="status" aria-live="polite">
        {copiedId ? 'Public link copied to clipboard.' : ''}
      </span>

      {reports.length > 0 ? <h2 className="sr-only">Saved analyses</h2> : null}

      {reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No saved reports"
          description="Reports you create in this browser appear here. They are summaries only — the full report stays available through its public link."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild>
                <Link to="/app/new">New analysis</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/app/new/describe">Describe in plain English</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>All reports</CardTitle>
                  <Badge variant="primary">{reports.length}</Badge>
                </div>
                <CardDescription>
                  Newest first. This list is local; there is no server-side account history.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                className="border-danger-border text-danger hover:bg-danger-soft hover:text-danger"
                onClick={() => setClearOpen(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear history
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {copyError ? (
              <Alert variant="destructive">
                <AlertTitle>Couldn&apos;t copy the link</AlertTitle>
                <AlertDescription>
                  Select the link below and copy it manually.
                  <span className="mt-1 block break-all font-mono text-xs">{copyError.url}</span>
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Report</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Monthly savings</TableHead>
                    <TableHead className="text-right">Savings</TableHead>
                    <TableHead>Workloads</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.map((entry) => (
                    <TableRow key={entry.publicId}>
                      <TableCell>
                        <Link
                          to={`/report/${entry.publicId}`}
                          aria-label={`Open report ${shortPublicId(entry.publicId)}`}
                          className="font-mono text-xs font-medium text-primary hover:underline"
                        >
                          {shortPublicId(entry.publicId)}
                        </Link>
                        <div className="mt-1 flex items-center gap-2">
                          <IntakeBadge source={entry.intakeSource} />
                          {copiedId === entry.publicId ? (
                            <span className="text-xs font-medium text-success">Copied</span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums text-success">
                        {formatUsd(entry.monthlySavings)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatPercent(entry.savingsPercentage)}
                      </TableCell>
                      <TableCell>
                        <p className="whitespace-nowrap text-sm text-foreground">
                          {entry.lineCount} {entry.lineCount === 1 ? 'line' : 'lines'}
                        </p>
                        <p
                          className="max-w-56 truncate text-xs text-muted-foreground"
                          title={reportModelNames(entry)}
                        >
                          {reportModelNames(entry) || '—'}
                        </p>
                      </TableCell>
                      <TableCell>
                        <ReportActions
                          entry={entry}
                          copiedId={copiedId}
                          onCopy={handleCopy}
                          onDelete={setDeleteTarget}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y divide-border md:hidden">
              {reports.map((entry) => (
                <li key={entry.publicId} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/report/${entry.publicId}`}
                        aria-label={`Open report ${shortPublicId(entry.publicId)}`}
                        className="font-mono text-sm font-medium text-primary hover:underline"
                      >
                        {shortPublicId(entry.publicId)}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <IntakeBadge source={entry.intakeSource} />
                        {copiedId === entry.publicId ? (
                          <span className="text-xs font-medium text-success">Copied</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-success">
                        {formatUsd(entry.monthlySavings)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatPercent(entry.savingsPercentage)} savings
                      </p>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Created</dt>
                      <dd className="mt-0.5 text-foreground">
                        <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Workloads</dt>
                      <dd className="mt-0.5 text-foreground">
                        {entry.lineCount} {entry.lineCount === 1 ? 'line' : 'lines'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">Models</dt>
                      <dd className="mt-0.5 truncate text-foreground">
                        {reportModelNames(entry) || '—'}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link
                        to={`/report/${entry.publicId}`}
                        aria-label={`Open report ${shortPublicId(entry.publicId)}`}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        Open
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(entry)}
                      aria-label={`Copy public link for report ${shortPublicId(entry.publicId)}`}
                    >
                      {copiedId === entry.publicId ? (
                        <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedId === entry.publicId ? 'Copied' : 'Copy'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:bg-danger-soft hover:text-danger"
                      onClick={() => setDeleteTarget(entry)}
                      aria-label={`Delete report ${shortPublicId(entry.publicId)}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Remove this report from history?</DialogTitle>
          <DialogDescription>
            This only removes the local entry. The public report link keeps working.
          </DialogDescription>
          {deleteTarget ? (
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              Report {deleteShortId}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (deleteTarget) handleDelete(deleteTarget);
              }}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogTitle>Clear report history?</DialogTitle>
          <DialogDescription>
            This removes every locally saved summary from this browser. Public report links keep
            working, and preferences are not changed.
          </DialogDescription>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleClearAll}>
              Clear history
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
