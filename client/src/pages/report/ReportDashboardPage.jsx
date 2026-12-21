import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Share2 } from 'lucide-react';

import { PageHeader } from '../../components/common/page-header.jsx';
import CostComparisonChart from '../../components/report/CostComparisonChart.jsx';
import ContributionChart from '../../components/report/ContributionChart.jsx';
import LeadForm from '../../components/report/LeadForm.jsx';
import ModelComparisonTable from '../../components/report/ModelComparisonTable.jsx';
import ReportLineCard from '../../components/report/ReportLineCard.jsx';
import ShareDialog from '../../components/report/ShareDialog.jsx';
import TopRecommendations from '../../components/report/TopRecommendations.jsx';
import {
  AssumptionsCard,
  ReportKpis,
  ShareMathCard,
  ThresholdCallout,
} from '../../components/report/ReportSections.jsx';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert.jsx';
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
import { recordReport } from '../../lib/reportHistory.js';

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

/** @param {'high'|'limited'|'standard'} level */
function getLeadCopy(level) {
  if (level === 'high') {
    return {
      heading: 'Talk through the contract case.',
      description:
        'At this savings level the next step is a committed-capacity conversation. Share a ' +
        'work email and Meterline can follow up about this report.',
      ctaLabel: 'Request a follow-up',
    };
  }
  if (level === 'limited') {
    return {
      heading: 'Get notified when prices move.',
      description:
        'This workload has limited optimization opportunity at today’s prices. Leave an ' +
        'email to hear about official price changes that could change the answer.',
      ctaLabel: 'Get price alerts',
    };
  }
  return {
    heading: 'Pressure-test these assumptions.',
    description:
      'Share a work email if you want help checking the estimate against your actual ' +
      'invoices and traffic mix.',
    ctaLabel: 'Request a review',
  };
}

function ReportLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading cost report">
      <div className="space-y-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-2xl" />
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

export default function ReportDashboardPage() {
  const { publicId } = useParams();
  const [shareOpen, setShareOpen] = useState(false);
  useDocumentTitle('Cost report');
  const { status, report, error, retry } = useReport(publicId);

  useEffect(() => {
    if (status === 'ready' && report) {
      recordReport(report);
    }
  }, [status, report]);

  if (status === 'loading') return <ReportLoading />;

  if (status === 'not_found') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Card className="w-full max-w-lg p-6 text-center">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Report not found
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            This link is invalid or the report has been removed. Report links are unguessable,
            so a truncated or edited URL will not resolve.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to="/app/new">Create an analysis</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/app/reports">Back to reports</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertTitle>The report could not be loaded</AlertTitle>
        <AlertDescription>
          <p>{error || 'The request failed before a report could be read.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
            <Button type="button" variant="ghost" size="sm" asChild>
              <Link to="/app/reports">Back to reports</Link>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  if (!report) return null;

  const lines = Array.isArray(report.lines) ? report.lines : [];
  const level = report.thresholds?.level ?? 'standard';
  const leadCopy = getLeadCopy(level);

  return (
    <div className="space-y-6">
      <div>
        <PageHeader
          eyebrow="Cost report"
          title="Where your LLM spend is going."
          description={`Deterministic estimate from your workload profile and dated official prices. Created ${formatDate(
            report.createdAt,
          )} · prices checked ${
            report.pricingCheckedAt ? formatDate(report.pricingCheckedAt) : 'date unavailable'
          }.`}
          actions={
            <div className="print-hidden flex flex-wrap gap-2">
              <Button variant="outline" asChild>
                <Link to="/app/new">Analyze another workload</Link>
              </Button>
              <Button type="button" onClick={() => setShareOpen(true)}>
                <Share2 className="size-4" aria-hidden="true" />
                Share report
              </Button>
            </div>
          }
        />
        <p className="mt-2 font-mono text-xs text-subtle-foreground">/{report.publicId}</p>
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

      <section className="space-y-4" aria-labelledby="workload-detail">
        <div>
          <h2 id="workload-detail" className="text-lg font-semibold tracking-tight text-foreground">
            Workload detail
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            What changed on each line, and the assumptions behind it.
          </p>
        </div>

        {lines.length > 0 ? (
          <div className="space-y-4">
            {lines.map((line) => (
              <ReportLineCard key={`${line.index}-${line.provider}-${line.modelId}`} line={line} />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground">
            No workload lines were recorded in this snapshot.
          </p>
        )}
      </section>

      <ThresholdCallout report={report} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ShareMathCard report={report} onOpenShare={() => setShareOpen(true)} />
        <AssumptionsCard report={report} />
      </div>

      <section id="lead" className="scroll-mt-24">
        <LeadForm
          reportPublicId={report.publicId}
          source={level === 'limited' ? 'price_alerts' : 'dashboard'}
          heading={leadCopy.heading}
          description={leadCopy.description}
          ctaLabel={leadCopy.ctaLabel}
        />
      </section>

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        publicId={report.publicId}
      />
    </div>
  );
}
