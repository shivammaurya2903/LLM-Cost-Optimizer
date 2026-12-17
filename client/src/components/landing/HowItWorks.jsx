import { SectionHeading } from './SectionHeading.jsx';

const steps = [
  {
    number: '01',
    title: 'Describe the workload',
    body: 'Requests per month, token counts, task type, quality bar, reuse and batch eligibility. Prefer prose? Plain-English intake extracts the same fields for review.',
  },
  {
    number: '02',
    title: 'Review the assumptions',
    body: 'Inferred fields are marked. Unknown numbers stay blank instead of being invented. Nothing is priced until you confirm.',
  },
  {
    number: '03',
    title: 'Read the math',
    body: 'A server-side engine applies optimizations in a fixed order, so no token is discounted twice. Monthly and annual estimates, per-lever contributions, shareable report.',
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="scroll-mt-24 border-t border-border bg-card"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <SectionHeading
          id="how-heading"
          eyebrow="How it works"
          title="Three steps, one deterministic calculation."
        />

        <ol className="mt-10 grid gap-4 lg:grid-cols-3">
          {steps.map((step) => (
            <li
              key={step.number}
              className="rounded-xl border border-border bg-background p-5"
            >
              <p className="font-mono text-xs tracking-wider text-primary">{step.number}</p>
              <h3 className="mt-2 text-base font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
