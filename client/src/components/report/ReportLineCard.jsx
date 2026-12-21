import { CheckCircle2, XCircle } from 'lucide-react';

import { Badge } from '../ui/badge.jsx';
import { Card } from '../ui/card.jsx';
import { formatUsd, toBooleanFlag, toFiniteNumber } from '../../lib/format.js';

const CHECKS = [
  { key: 'routing', label: 'Intelligent routing' },
  { key: 'caching', label: 'Prompt caching' },
  { key: 'batch', label: 'Batch processing' },
];

/**
 * One workload line: costs, eligibility and the assumptions behind it.
 * @param {{ line: Record<string, any> }} props
 */
export default function ReportLineCard({ line }) {
  const savings = toFiniteNumber(line.monthlySavings, 0);
  const assumptions = Array.isArray(line.assumptions) ? line.assumptions : [];
  const alternative = line.alternativeModel;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight text-foreground">
            {line.displayName || 'Workload'}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-subtle-foreground">
            {line.provider} · {line.modelId}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm tabular-nums text-muted-foreground">
            {formatUsd(line.baselineMonthlyCost)}
            <span aria-hidden="true" className="px-1.5 text-subtle-foreground">
              →
            </span>
            <span className="font-semibold text-foreground">
              {formatUsd(line.optimizedMonthlyCost)}
            </span>
            <span className="ml-1 text-xs text-subtle-foreground">/mo</span>
          </p>
          {savings > 0 ? <Badge variant="success">+{formatUsd(savings)}/mo</Badge> : null}
        </div>
      </div>

      {line.explanation ? (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{line.explanation}</p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {CHECKS.map((check) => {
          const entry = line.eligibility?.[check.key] ?? {};
          const eligible = toBooleanFlag(entry.eligible, false) === true;

          return (
            <div key={check.key} className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5">
                {eligible ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                ) : (
                  <XCircle
                    className="size-4 shrink-0 text-subtle-foreground"
                    aria-hidden="true"
                  />
                )}
                <p className="text-xs font-medium text-foreground">{check.label}</p>
                <span className="sr-only">{eligible ? 'Eligible.' : 'Not eligible.'}</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                {entry.reason || 'No eligibility note was recorded for this lever.'}
              </p>
            </div>
          );
        })}
      </div>

      {assumptions.length > 0 ? (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            Line assumptions
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-muted-foreground">
            {assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        </details>
      ) : null}

      {alternative ? (
        <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
          Informational alternative (not added to the total): full-switch to{' '}
          <span className="font-medium text-foreground">{alternative.displayName}</span> would
          cost {formatUsd(alternative.monthlyCost)}/mo.
        </p>
      ) : null}
    </Card>
  );
}
