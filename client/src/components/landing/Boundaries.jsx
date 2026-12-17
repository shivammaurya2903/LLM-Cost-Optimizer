import { Check } from 'lucide-react';

import { SectionHeading } from './SectionHeading.jsx';

const boundaries = [
  {
    title: 'Connect to your provider account',
    body: 'No API keys, no OAuth, no billing access.',
  },
  {
    title: 'Modify production traffic',
    body: 'No proxying, rerouting, or gateway changes.',
  },
  {
    title: 'Guarantee savings',
    body: 'Every number is an estimate; eligibility assumptions are documented.',
  },
  {
    title: 'Hide the Meterline assumption',
    body: 'Labeled in the UI, API response, and report.',
  },
];

export function Boundaries() {
  return (
    <section
      id="boundaries"
      aria-labelledby="boundaries-heading"
      className="scroll-mt-24 border-y border-border bg-card"
    >
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-20">
        <SectionHeading
          id="boundaries-heading"
          eyebrow="Boundaries"
          title="What TokenPilot will not do."
          intro="Trust comes from clear limits. This product is deliberately narrow: analysis you can audit, not automation you have to babysit."
        />

        <ul className="divide-y divide-border border-t border-border">
          {boundaries.map((item) => (
            <li key={item.title} className="flex gap-3 py-4">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft">
                <Check aria-hidden="true" className="size-3 text-success" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
