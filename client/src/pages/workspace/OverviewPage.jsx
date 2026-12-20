import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarRange,
  Layers,
  LineChart,
  MessageSquare,
  PenLine,
  RefreshCw,
  TrendingDown,
  Wallet,
} from 'lucide-react';

import { EmptyState } from '../../components/common/empty-state.jsx';
import { PageHeader } from '../../components/common/page-header.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { usePricing } from '../../hooks/usePricing.js';
import { useReportHistory } from '../../hooks/useReportHistory.js';
import { formatDate, formatNumber, formatPercent, formatUsd } from '../../lib/format.js';

const LEVERS = [
  { key: 'routing', label: 'Intelligent routing', barClass: 'bg-primary' },
  { key: 'downgrade', label: 'Model downgrade', barClass: 'bg-primary/50' },
  { key: 'caching', label: 'Prompt caching', barClass: 'bg-teal' },
  { key: 'batch', label: 'Batch processing', barClass: 'bg-success' },
  { key: 'meterline', label: 'Meterline assumption', barClass: 'bg-subtle-foreground' },
];

const KPI_TONES = {
  success: 'bg-success-soft text-success',
  primary: 'bg-primary-soft text-primary',
  teal: 'bg-teal-soft text-teal',
  neutral: 'bg-muted text-muted-foreground',
};

const STEPS = [
  {
    title: 'Describe workload',
    description:
      'Enter requests, token sizes and task details manually, or start from a plain-English description.',
  },
  {
    title: 'Review assumptions',
    description:
      'Check each line, confirm inferred fields and keep the assumptions visible before anything is calculated.',
  },
  {
    title: 'Read the math',
    description:
      'See the baseline, each savings lever and the optimized monthly and annual estimates, with the Meterline assumption labeled.',
  },
];

/**
 * @param {{
 *   label: string,
 *   value: string,
 *   sub: string,
 *   icon: import('lucide-react').LucideIcon,
 *   tone: keyof typeof KPI_TONES,
 *   valueClassName?: string
 * }} props
 */
function KpiCard({ label, value, sub, icon: Icon, tone, valueClassName = 'text-foreground' }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </p>
        <span
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${KPI_TONES[tone]}`}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className={`mt-3 text-2xl font-semibold tabular-nums tracking-tight ${valueClassName}`}>
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{sub}</p>
    </Card>
  );
}

/**
 * @param {{ report: Record<string, any> }} props
 */
function LeverMixCard({ report }) {
  const values = LEVERS.map((lever) => {
    const value = Number(report.levers?.[lever.key]);
    return Number.isFinite(value) && value > 0 ? value : 0;
  });
  const max = Math.max(...values, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Latest lever mix</CardTitle>
        <CardDescription>
          Monthly savings attributed to each lever in the summary saved on{' '}
          {formatDate(report.createdAt)}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {max === 0 ? (
          <p className="text-sm leading-6 text-muted-foreground">
            This saved report recorded no individual lever savings. Open the full report for its
            assumptions and breakdown.
          </p>
        ) : (
          <ul className="space-y-4">
            {LEVERS.map((lever, index) => {
              const value = values[index];
              const width = max > 0 ? (value / max) * 100 : 0;
              return (
                <li key={lever.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-foreground">{lever.label}</span>
                    <span className="text-sm font-medium tabular-nums text-foreground">
                      {formatUsd(value)}
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`${lever.label}: ${formatUsd(value)}`}
                  >
                    <div
                      className={`h-full rounded-full ${lever.barClass}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-5 border-t border-border pt-3 text-[11px] leading-5 text-subtle-foreground">
          The Meterline committed-capacity discount is a configurable scenario assumption (default
          20%), not a published provider price. Estimates are not guarantees.
        </p>

        <Link
          to={`/report/${report.publicId}`}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Open full report
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}

/**
 * @param {{ reports: Array<Record<string, any>> }} props
 */
function RecentAnalysesCard({ reports }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Recent analyses</CardTitle>
            <CardDescription>Saved in this browser only.</CardDescription>
          </div>
          <Link
            to="/app/reports"
            className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Report</TableHead>
              <TableHead className="hidden sm:table-cell">Saved</TableHead>
              <TableHead className="text-right">Monthly savings</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Open</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports.map((entry) => {
              const shortId = entry.publicId.slice(0, 8);
              return (
                <TableRow key={entry.publicId}>
                  <TableCell>
                    <Link
                      to={`/report/${entry.publicId}`}
                      aria-label={`Open report ${shortId}`}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {shortId}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                    <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums text-success">
                    {formatUsd(entry.monthlySavings)}
                  </TableCell>
                  <TableCell className="hidden text-right sm:table-cell">
                    <Link
                      to={`/report/${entry.publicId}`}
                      aria-label={`Open report ${shortId}`}
                      className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline"
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function StartAnotherCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Start another analysis</CardTitle>
        <CardDescription>
          Build a new estimate against the same dated official prices. Nothing is calculated until you
          confirm the workload.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <Link
          to="/app/new"
          className="group flex items-start gap-3 rounded-lg border border-border p-3 hover:border-border-strong hover:bg-muted/50"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <PenLine className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">Manual workload entry</span>
            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
              Enter the nine fields per line for full control.
            </span>
          </span>
          <ArrowRight
            className="mt-2 h-4 w-4 shrink-0 text-subtle-foreground group-hover:text-primary"
            aria-hidden="true"
          />
        </Link>

        <Link
          to="/app/new/describe"
          className="group flex items-start gap-3 rounded-lg border border-border p-3 hover:border-border-strong hover:bg-muted/50"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">Plain English</span>
            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
              Describe the workload and review the extracted fields.
            </span>
          </span>
          <ArrowRight
            className="mt-2 h-4 w-4 shrink-0 text-subtle-foreground group-hover:text-primary"
            aria-hidden="true"
          />
        </Link>
      </CardContent>
    </Card>
  );
}

/**
 * @param {{
 *   pricing: {
 *     status: 'loading'|'ready'|'error',
 *     models: Array<Record<string, any>>,
 *     error: string|null,
 *     reload: () => void
 *   }
 * }} props
 */
function PricingSnapshotCard({ pricing }) {
  const providerCount = new Set(pricing.models.map((model) => model.provider)).size;
  let latestCheck = '';
  for (const model of pricing.models) {
    const time = Date.parse(model.dateChecked);
    if (Number.isNaN(time)) continue;
    if (!latestCheck || time > Date.parse(latestCheck)) latestCheck = model.dateChecked;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pricing snapshot</CardTitle>
        <CardDescription>Dated official list prices used by new analyses.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {pricing.status === 'loading' ? (
          <div className="space-y-2" aria-busy="true">
            <span className="sr-only">Loading pricing snapshot</span>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : null}

        {pricing.status === 'error' ? (
          <div className="space-y-3">
            <p className="text-sm leading-6 text-danger">
              {pricing.error || 'Could not load the pricing snapshot.'}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={pricing.reload}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : null}

        {pricing.status === 'ready' ? (
          pricing.models.length === 0 ? (
            <p className="text-sm leading-6 text-muted-foreground">
              No active prices are loaded right now. New analyses cannot be calculated until the
              catalogue is available.
            </p>
          ) : (
            <>
              <p className="text-sm leading-6 text-foreground">
                <span className="text-2xl font-semibold tabular-nums">
                  {formatNumber(pricing.models.length)}
                </span>{' '}
                models from {providerCount} {providerCount === 1 ? 'provider' : 'providers'}
              </p>
              <p className="text-xs text-muted-foreground">
                Prices checked {formatDate(latestCheck)}
              </p>
              <Link
                to="/app/pricing"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                View pricing catalogue
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </>
          )
        ) : null}

        <p className="border-t border-border pt-3 text-[11px] leading-5 text-subtle-foreground">
          Estimates include a configurable Meterline committed-capacity scenario (default 20%), an
          assignment assumption rather than a provider price.
        </p>
      </CardContent>
    </Card>
  );
}

function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="space-y-3">
      <h2 id="how-it-works-heading" className="text-sm font-semibold tracking-tight">
        How it works
      </h2>
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="rounded-xl border border-border bg-card p-4 shadow-card">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
              {index + 1}
            </span>
            <p className="mt-3 text-sm font-medium text-foreground">{step.title}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{step.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * @param {{ pricing: Parameters<typeof PricingSnapshotCard>[0]['pricing'] }} props
 */
function EmptyOverview({ pricing }) {
  return (
    <div className="space-y-6">
      <EmptyState
        icon={LineChart}
        title="No analyses yet"
        description="Create your first analysis to see savings estimates here. Reports are saved in this browser."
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <HowItWorks />
        <PricingSnapshotCard pricing={pricing} />
      </div>
    </div>
  );
}

export default function OverviewPage() {
  useDocumentTitle('Overview');
  const history = useReportHistory();
  const pricing = usePricing();
  const latest = history.length > 0 ? history[0] : null;
  const latestModelCount = latest && Array.isArray(latest.models) ? latest.models.length : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Overview"
        description="Your latest analysis, saved in this browser."
      />

      {latest ? (
        <>
          <section aria-labelledby="overview-kpis-heading">
            <h2 id="overview-kpis-heading" className="sr-only">
              Latest analysis summary
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Potential monthly savings"
                value={formatUsd(latest.monthlySavings)}
                sub={`From your saved analysis · ${formatDate(latest.createdAt)}`}
                icon={TrendingDown}
                tone="success"
                valueClassName="text-success"
              />
              <KpiCard
                label="Optimized monthly spend"
                value={formatUsd(latest.optimizedMonthlyCost)}
                sub={`${formatPercent(latest.savingsPercentage)} below baseline`}
                icon={Wallet}
                tone="primary"
              />
              <KpiCard
                label="Estimated annual savings"
                value={formatUsd(latest.annualSavings)}
                sub="Monthly estimate × 12"
                icon={CalendarRange}
                tone="teal"
              />
              <KpiCard
                label="Workloads analyzed"
                value={formatNumber(latest.lineCount)}
                sub={`Across ${latestModelCount} ${
                  latestModelCount === 1 ? 'model' : 'models'
                }`}
                icon={Layers}
                tone="neutral"
              />
            </div>
            <p className="mt-2 text-xs text-subtle-foreground">
              Estimates from your last saved report. Not a guarantee.
            </p>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-6">
              <LeverMixCard report={latest} />
              <RecentAnalysesCard reports={history.slice(0, 5)} />
            </div>
            <div className="min-w-0 space-y-6">
              <StartAnotherCard />
              <PricingSnapshotCard pricing={pricing} />
            </div>
          </div>
        </>
      ) : (
        <EmptyOverview pricing={pricing} />
      )}
    </div>
  );
}
