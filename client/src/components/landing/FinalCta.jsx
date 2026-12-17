import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import { Button } from '../ui/button.jsx';

export function FinalCta() {
  return (
    <section aria-labelledby="cta-heading">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="rounded-xl bg-navy p-8 sm:p-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-xl">
            <h2
              id="cta-heading"
              className="text-2xl font-semibold tracking-tight text-white sm:text-3xl"
            >
              Start with the workload you already know.
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/75">
              Five minutes of input, a deterministic estimate, and a report you can share with
              finance or your platform team.
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
            <Button asChild className="h-10 w-full px-5 sm:w-auto">
              <Link to="/app/new">
                Analyze your LLM spend
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Link
              to="/app/new/describe"
              className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-white/25 px-5 text-sm font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10 sm:w-auto"
            >
              Describe it in plain English
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
