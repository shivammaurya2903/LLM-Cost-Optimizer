import { ArrowDownNarrowWide, Database, Handshake, Layers, Waypoints } from 'lucide-react';

import { Card } from '../ui/card.jsx';
import { formatUsd, toBooleanFlag, toFiniteNumber } from '../../lib/format.js';
import { LEVER_META } from './ContributionChart.jsx';

const LEVER_ICONS = {
  routing: Waypoints,
  downgrade: ArrowDownNarrowWide,
  caching: Database,
  batch: Layers,
  meterline: Handshake,
};

const EMPTY_COPY =
  'No optimization lever is eligible for this workload with the current catalogue (for ' +
  'example, the provider does not document batch pricing or no smaller tier exists). Nothing ' +
  'was added to the estimate.';

/**
 * Ranks the eligible levers by modeled monthly savings and shows the top three.
 * Accepts either report.topOptions or the full options list.
 *
 * @param {{ options?: Array<Record<string, any>> }} props
 */
export default function TopRecommendations({ options }) {
  const ranked = (Array.isArray(options) ? options : [])
    .filter(
      (option) =>
        option &&
        toBooleanFlag(option.eligible, false) === true &&
        toFiniteNumber(option.monthlySavings, 0) > 0,
    )
    .sort((a, b) => toFiniteNumber(b.monthlySavings, 0) - toFiniteNumber(a.monthlySavings, 0))
    .slice(0, 3);

  return (
    <section className="space-y-4" aria-labelledby="top-opportunities">
      <div>
        <h2 id="top-opportunities" className="text-lg font-semibold tracking-tight text-foreground">
          Top three optimization opportunities
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Ranked by modeled monthly savings. The Meterline line is an assignment assumption.
        </p>
      </div>

      {ranked.length === 0 ? (
        <p className="rounded-xl border border-border bg-muted/40 p-5 text-sm leading-6 text-muted-foreground">
          {EMPTY_COPY}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((option, index) => {
            const meta = LEVER_META.find((lever) => lever.key === option.lever);
            const Icon = LEVER_ICONS[option.lever] ?? Waypoints;
            const monthly = toFiniteNumber(option.monthlySavings, 0);

            return (
              <Card key={option.lever} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tabular-nums text-subtle-foreground">
                    #{index + 1}
                  </span>
                  <span className="flex size-8 items-center justify-center rounded-md border border-border bg-primary-soft text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </div>

                <p className="mt-3 text-sm font-medium text-foreground">
                  {meta?.label ?? option.lever}
                </p>
                <p className="mt-2 text-xl font-semibold tracking-tight tabular-nums text-success">
                  {formatUsd(monthly)}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span>
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-subtle-foreground">
                  {formatUsd(monthly * 12)} /yr
                </p>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {option.reason || 'Eligible under the current catalogue.'}
                </p>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
