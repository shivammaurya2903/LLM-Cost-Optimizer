import { useRef, useState } from 'react';
import { CalendarRange, Check, Copy, ExternalLink, Printer, Receipt, Share2, Sparkles, TrendingDown } from 'lucide-react';

import { Button } from '../ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card.jsx';
import { Input } from '../ui/input.jsx';
import MetricCard from './MetricCard.jsx';
import { interactiveReportUrl, serverReportUrl } from '../../lib/reportLinks.js';
import { formatPercent, formatUsd, toFiniteNumber } from '../../lib/format.js';

/**
 * Meterline discount defaults to 20 only when the field is absent; an explicit
 * 0 or numeric string must be preserved.
 * @param {Record<string, any>} report
 * @returns {number}
 */
function meterlineDiscountOf(report) {
  const raw = report?.meterlineDiscountPercent;
  if (raw === null || raw === undefined || raw === '') return 20;
  return toFiniteNumber(raw, 20);
}

/**
 * Four headline metrics plus the labeling footnote.
 * @param {{ report: Record<string, any> }} props
 */
export function ReportKpis({ report }) {
  const baseline = toFiniteNumber(report.baselineMonthlyCost, 0);
  const optimized = toFiniteNumber(report.optimizedMonthlyCost, 0);
  const monthlySavings = toFiniteNumber(report.monthlySavings, 0);
  const annualSavings = toFiniteNumber(report.annualSavings, 0);
  const savingsPercentage = toFiniteNumber(report.savingsPercentage, 0);
  const discount = meterlineDiscountOf(report);
  const meterlineNote =
    discount > 0
      ? `Includes the ${discount}% Meterline committed-capacity assumption applied to residual cost.`
      : 'The Meterline committed-capacity scenario is disabled for this report.';

  return (
    <section aria-label="Report totals">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Current monthly spend"
          value={formatUsd(baseline)}
          hint="Baseline at snapshot prices"
          icon={Receipt}
        />
        <MetricCard
          label="Estimated optimized"
          value={formatUsd(optimized)}
          hint={
            monthlySavings > 0
              ? `${formatUsd(monthlySavings)} below baseline`
              : 'No modeled reduction at these prices'
          }
          icon={Sparkles}
          tone="teal"
        />
        <MetricCard
          label="Potential monthly savings"
          value={formatUsd(monthlySavings)}
          hint={`${formatPercent(savingsPercentage)} of current spend`}
          icon={TrendingDown}
          tone="success"
        />
        <MetricCard
          label="Estimated annual savings"
          value={formatUsd(annualSavings)}
          hint="Monthly estimate × 12"
          icon={CalendarRange}
        />
      </div>

      <p className="mt-2 text-xs leading-5 text-subtle-foreground">
        Estimate, not a guarantee. {meterlineNote}
      </p>
    </section>
  );
}

/**
 * Honest threshold copy for high / limited / standard savings levels.
 * @param {{ report: Record<string, any> }} props
 */
export function ThresholdCallout({ report }) {
  const level = report.thresholds?.level;
  const monthlySavings = toFiniteNumber(report.monthlySavings, 0);
  const savingsPercentage = toFiniteNumber(report.savingsPercentage, 0);
  const discount = meterlineDiscountOf(report);

  if (level === 'high') {
    return (
      <Card className="border-success-border bg-success-soft/50 p-5" role="note">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Estimated savings exceed $1,000 per month.
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Large enough to justify a contract conversation.{' '}
          {discount > 0
            ? `The ${discount}% Meterline committed-capacity assumption is labeled as an assignment assumption — not a provider-wide discount.`
            : 'The Meterline committed-capacity scenario is disabled for this report.'}
        </p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <a href="#lead">Talk to Meterline</a>
        </Button>
      </Card>
    );
  }

  if (level === 'limited') {
    return (
      <Card className="bg-muted/60 p-5" role="note">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          The honest answer: limited optimization opportunity.
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Modeled savings are {formatUsd(monthlySavings)} per month, or{' '}
          {formatPercent(savingsPercentage)} of current spend. At this scale the eligible levers
          do not move the estimate much. Official prices change over time; re-running this
          workload after a price update is the most likely way the answer changes.
        </p>
      </Card>
    );
  }

  return (
    <Card className="bg-muted/60 p-5" role="note">
      <h2 className="text-base font-semibold tracking-tight text-foreground">
        A meaningful, but not guaranteed, gap.
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
        Modeled savings are {formatUsd(monthlySavings)} per month (
        {formatPercent(savingsPercentage)} of current spend). Pressure-test the assumptions
        against your actual invoice and traffic mix before treating the number as budget. The
        Meterline portion remains an assignment assumption.
      </p>
    </Card>
  );
}

/**
 * Report-level assumptions and the disclaimer.
 * @param {{ report: Record<string, any> }} props
 */
export function AssumptionsCard({ report }) {
  const assumptions = Array.isArray(report.assumptions) ? report.assumptions : [];

  return (
    <Card className="print-block">
      <CardHeader>
        <CardTitle>Assumptions behind this report</CardTitle>
        <CardDescription>
          Everything material to the estimate, in plain language.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {assumptions.length > 0 ? (
          <ul className="space-y-2.5">
            {assumptions.map((assumption) => (
              <li key={assumption} className="flex gap-2 text-sm leading-6 text-muted-foreground">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-border-strong" />
                <span>{assumption}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">
            No additional assumptions were recorded for this snapshot.
          </p>
        )}

        {report.disclaimer ? (
          <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-subtle-foreground">
            {report.disclaimer}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * Public-link card: copy the URL, open the snapshot, print, or open the share sheet.
 * @param {{ report: Record<string, any>, onOpenShare: () => void }} props
 */
export function ShareMathCard({ report, onOpenShare }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const inputRef = useRef(null);
  const publicUrl = serverReportUrl(report.publicId);

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable.');
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    }
  }

  return (
    <Card className="print-block">
      <CardHeader>
        <CardTitle>Share the math</CardTitle>
        <CardDescription>
          A read-only snapshot anyone can check without an account. The copied link includes
          Open Graph/Twitter preview metadata.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm leading-6 text-muted-foreground">
          The public snapshot contains the totals, lever contributions and assumptions. It never
          includes your email, company, prompts or internal identifiers.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            ref={inputRef}
            readOnly
            value={publicUrl}
            aria-label="Public report URL"
            className="font-mono text-xs"
            onFocus={(event) => event.target.select()}
          />
          <Button type="button" variant="outline" onClick={handleCopy} className="shrink-0">
            {copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>

        {copyFailed ? (
          <p role="alert" className="text-xs leading-5 text-muted-foreground">
            Couldn&apos;t copy automatically — the link is selected; press Ctrl/Cmd+C.
          </p>
        ) : copied ? (
          <p role="status" className="text-xs leading-5 text-subtle-foreground">
            Public link copied to the clipboard.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={onOpenShare}>
            <Share2 className="size-4" aria-hidden="true" />
            Share report
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="size-4" aria-hidden="true" />
            Print / PDF
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Open public report
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
          <a
            href={interactiveReportUrl(report.publicId)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            Interactive report
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
