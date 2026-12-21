import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Printer } from 'lucide-react';

import PublicLayout from '../../components/layout/PublicLayout.jsx';
import CostComparisonChart from '../../components/report/CostComparisonChart.jsx';
import ContributionChart from '../../components/report/ContributionChart.jsx';
import LeadForm from '../../components/report/LeadForm.jsx';
import ModelComparisonTable from '../../components/report/ModelComparisonTable.jsx';
import ReportLineCard from '../../components/report/ReportLineCard.jsx';
import TopRecommendations from '../../components/report/TopRecommendations.jsx';
import { AssumptionsCard, ReportKpis } from '../../components/report/ReportSections.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useReport } from '../../hooks/useReport.js';
import { formatDate, toBooleanFlag, toFiniteNumber } from '../../lib/format.js';
import { serverReportUrl } from '../../lib/reportLinks.js';

/** @param {Record<string, any>} report */
function getOptions(report) {
  if (Array.isArray(report.topOptions) && report.topOptions.length > 0) {
    return report.topOptions;
  }
  return (Array.isArray(report.options) ? report.options : [])
    .filter(
      (option) =>
        toBooleanFlag(option?.eligible, false) === true &&
        toFiniteNumber(option?.monthlySavings, 0) > 0,
    )
    .sort((a, b) => toFiniteNumber(b.monthlySavings, 0) - toFiniteNumber(a.monthlySavings, 0));
}

function PublicLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading shared report">
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-8 w-full max-w-sm" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[340px] rounded-xl" />
        <Skeleton className="h-[340px] rounded-xl" />
      </div>
    </div>
  );
}

/** @param {{ title: string, message: string, children?: React.ReactNode }} props */
function PublicMessage({ title, message, children }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Card className="w-full max-w-lg p-6 text-center">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>
      </Card>
    </div>
  );
}

export default function PublicReportPage() {
  const { publicId } = useParams();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  useDocumentTitle('Shared cost report');
  const { status, report, error, retry } = useReport(publicId);

  async function handleCopy() {
    const url = serverReportUrl(publicId);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable.');
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  if (status === 'loading') {
    return (
      <PublicLayout>
        <PublicLoading />
      </PublicLayout>
    );
  }

  if (status === 'not_found') {
    return (
      <PublicLayout>
        <PublicMessage
          title="Report not found"
          message="This shared link is invalid or the report has been removed. Report links are unguessable, so a truncated or edited URL will not resolve."
        >
          <Button asChild>
            <Link to="/app/new">Create your own analysis</Link>
          </Button>
        </PublicMessage>
      </PublicLayout>
    );
  }

  if (status === 'error') {
    return (
      <PublicLayout>
        <PublicMessage
          title="This report could not be loaded"
          message={error || 'The request failed before a report could be read.'}
        >
          <Button type="button" variant="outline" onClick={retry}>
            Retry
          </Button>
          <Button asChild>
            <Link to="/app/new">Create your own analysis</Link>
          </Button>
        </PublicMessage>
      </PublicLayout>
    );
  }

  if (!report) {
    return (
      <PublicLayout>
        <PublicMessage
          title="Report not found"
          message="This shared link is invalid or the report has been removed."
        >
          <Button asChild>
            <Link to="/app/new">Create your own analysis</Link>
          </Button>
        </PublicMessage>
      </PublicLayout>
    );
  }

  const lines = Array.isArray(report.lines) ? report.lines : [];

  return (
    <PublicLayout>
      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">Shared report</Badge>
            <p className="text-xs leading-5 text-muted-foreground">
              Read-only · created {formatDate(report.createdAt)} · generated with TokenPilot
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                LLM API cost report
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Estimated monthly spend at dated official prices, and where the savings come
                from.
              </p>
            </div>

            <div className="print-hidden flex shrink-0 flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                {copied ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                {copied ? 'Copied' : 'Copy link'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="size-4" aria-hidden="true" />
                Print
              </Button>
            </div>
          </div>

          {copyFailed ? (
            <p role="alert" className="text-xs leading-5 text-muted-foreground">
              Couldn&apos;t copy automatically. Select the address bar to copy the link.
            </p>
          ) : null}
        </div>

        <ReportKpis report={report} />

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="print-block">
            <CardHeader>
              <CardTitle>Current vs estimated optimized</CardTitle>
              <CardDescription>Monthly spend at snapshot prices.</CardDescription>
            </CardHeader>
            <CardContent>
              <CostComparisonChart
                baseline={report.baselineMonthlyCost}
                optimized={report.optimizedMonthlyCost}
              />
            </CardContent>
          </Card>
          <Card className="print-block">
            <CardHeader>
              <CardTitle>Where the savings come from</CardTitle>
              <CardDescription>
                Marginal contribution of each lever; the Meterline line is an assignment
                assumption.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ContributionChart levers={report.levers} />
            </CardContent>
          </Card>
        </div>

        <TopRecommendations options={getOptions(report)} />

        <ModelComparisonTable lines={lines} />

        <section className="space-y-4" aria-labelledby="public-workload-detail">
          <div>
            <h2
              id="public-workload-detail"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Workload assumptions
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Per-line costs, eligibility and assumptions. The alternative model column is a
              full-switch reference only.
            </p>
          </div>

          {lines.length > 0 ? (
            <div className="space-y-4">
              {lines.map((line) => (
                <ReportLineCard
                  key={`${line.index}-${line.provider}-${line.modelId}`}
                  line={line}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground">
              No workload lines were recorded in this snapshot.
            </p>
          )}
        </section>

        <AssumptionsCard report={report} />

        <section aria-labelledby="public-lead-heading">
          <h2 id="public-lead-heading" className="sr-only">
            Follow up on this report
          </h2>
          <LeadForm
            reportPublicId={report.publicId}
            source="public_report"
            heading="Want help acting on these savings?"
            description="Share a work email and we can follow up about this report. Contact details are stored separately and never shown on the public report."
            ctaLabel="Send my email"
          />
        </section>

        <Card className="print-hidden p-6 text-center">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Run this analysis on your own workload
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Enter your workload profile and get a deterministic estimate at dated official
            prices. No provider credentials required.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to="/app/new">Create your own analysis</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/app">Open workspace</Link>
            </Button>
          </div>
        </Card>
      </div>
    </PublicLayout>
  );
}
