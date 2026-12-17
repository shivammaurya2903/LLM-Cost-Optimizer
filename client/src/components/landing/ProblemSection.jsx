import { SectionHeading } from './SectionHeading.jsx';

const problems = [
  {
    number: '01',
    title: 'Mixed traffic, one model',
    body: 'Classification jobs and long-form reasoning often run on the same flagship model because that is how the product grew.',
  },
  {
    number: '02',
    title: 'Invisible reuse',
    body: 'Stable system prompts and RAG context repeat on every call. If they fit a provider cache, most teams never measure it.',
  },
  {
    number: '03',
    title: 'Timing is unmanaged',
    body: 'Nightly enrichment and back-office jobs do not need real-time latency — but they are billed as if they do.',
  },
];

export function ProblemSection() {
  return (
    <section
      id="why-tokenpilot"
      aria-labelledby="problem-heading"
      className="scroll-mt-24"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <SectionHeading
          id="problem-heading"
          eyebrow="The problem"
          title="Cost decisions are spread across teams that don’t share a spreadsheet."
          intro="Engineering ships features. Finance sees the invoice. Nobody owns the question: “which traffic actually needs the expensive model?” Most optimization advice is generic — your workload is not."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {problems.map((problem) => (
            <article
              key={problem.title}
              className="rounded-xl border border-border bg-card p-5 shadow-card"
            >
              <p className="font-mono text-xs tracking-wider text-primary">{problem.number}</p>
              <h3 className="mt-2 text-base font-semibold text-foreground">{problem.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{problem.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
