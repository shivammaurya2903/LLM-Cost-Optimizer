import { AlertTriangle } from 'lucide-react';

import { Badge } from '../ui/badge.jsx';
import { SectionHeading } from './SectionHeading.jsx';

const levers = [
  {
    name: 'Intelligent routing',
    tag: 'Model choice',
    body: 'Send traffic that does not need the flagship model to a smaller model in the same provider. Eligibility depends on task type and quality bar.',
  },
  {
    name: 'Model downgrade',
    tag: 'Model choice',
    body: 'Move non-routed flagship traffic to a mid-tier model using official prices for the exact model IDs selected.',
  },
  {
    name: 'Prompt caching',
    tag: 'Input tokens',
    body: 'Cached input rates apply only where providers document them.',
  },
  {
    name: 'Batch processing',
    tag: 'Timing',
    body: 'Batch multipliers apply only where providers document batch pricing; everything else is marked ineligible.',
  },
];

export function LeversSection() {
  return (
    <section id="levers" aria-labelledby="levers-heading" className="scroll-mt-24">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <SectionHeading
          id="levers-heading"
          eyebrow="What gets modeled"
          title="Four levers, plus one clearly labeled assumption."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {levers.map((lever) => (
            <article
              key={lever.name}
              className="rounded-xl border border-border bg-card p-5 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">{lever.name}</h3>
                <Badge variant="outline">{lever.tag}</Badge>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{lever.body}</p>
            </article>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-warning-border bg-warning-soft p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Meterline 20% committed-capacity discount — an assignment assumption
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-foreground/80">
                By default, results apply an additional 20% to the residual optimized cost to model
                a committed-capacity agreement. The scenario can be adjusted or disabled in an
                analysis. It is not an actual provider-wide discount: it is an assignment
                assumption, applied to the residual, and labeled in every report.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
