import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

import { Button } from '../ui/button.jsx';
import { SampleReportCard } from './SampleReportCard.jsx';

const trustPoints = [
  'No provider API keys',
  'No production changes',
  'Dated pricing sources',
  'Estimates, not promises',
];

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="border-b border-border bg-background">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-12 lg:pt-20 lg:pb-20">
        <div>
          <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] tracking-[0.06em] text-muted-foreground uppercase sm:text-[11px] sm:tracking-[0.16em]">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />
            LLM cost analysis · no credentials required
          </p>

          <h1
            id="hero-heading"
            className="mt-6 max-w-xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl"
          >
            Your LLM bill is hiding four savings levers.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            TokenPilot turns a workload profile into a deterministic cost estimate: what you pay
            today, what the same work could cost with routing, caching, and batch processing — and
            exactly which assumptions produced the gap.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild className="h-10 w-full px-5 sm:w-auto">
              <Link to="/app/new">
                Analyze a workload
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 w-full border-border bg-card px-5 sm:w-auto"
            >
              <Link to="/app/new/describe">Describe it in plain English</Link>
            </Button>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {trustPoints.map((point) => (
              <li key={point} className="flex items-center gap-1.5">
                <Check aria-hidden="true" className="size-3.5 shrink-0 text-success" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <SampleReportCard />
      </div>
    </section>
  );
}
