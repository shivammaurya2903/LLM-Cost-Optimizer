import { Link } from 'react-router-dom';

const levers = [
  {
    name: 'Intelligent routing',
    tag: 'Model choice',
    body: 'Send the traffic that does not need your flagship model to a smaller model in the same provider. Eligibility depends on task type and how strict your quality bar is.',
  },
  {
    name: 'Model downgrade',
    tag: 'Model choice',
    body: 'Move non-routed flagship traffic to a mid-tier model. TokenPilot compares official prices for the exact model IDs you select — not vague “AI model” placeholders.',
  },
  {
    name: 'Prompt caching',
    tag: 'Input tokens',
    body: 'If a stable prefix repeats across requests, providers charge less for those cached input tokens. Savings apply only where the provider documents a cached-input rate.',
  },
  {
    name: 'Batch processing',
    tag: 'Timing',
    body: 'Requests that tolerate delayed processing can go through batch APIs. Discounts apply only where the provider documents batch pricing; the rest are marked ineligible.',
  },
];

const faqs = [
  {
    q: 'Do I need to connect my provider account?',
    a: 'No. TokenPilot never asks for API keys or provider credentials. You enter a workload profile — request volume, token counts, task type, and reuse patterns — and the estimate is computed server-side from documented prices.',
  },
  {
    q: 'Does TokenPilot change my production traffic?',
    a: 'No. It is an analysis and recommendation tool. It does not reroute, migrate, or modify any API calls. You decide what, if anything, to implement.',
  },
  {
    q: 'Are the savings guaranteed?',
    a: 'No. Estimates depend on your inputs, provider prices at the snapshot date, and modeling assumptions such as routing eligibility. Real results depend on evaluation and implementation. The Meterline 20% committed-capacity discount is an assignment assumption, not a provider-wide offer.',
  },
  {
    q: 'Where do the prices come from?',
    a: 'Official provider pricing pages, checked on 2026-12-16 and recorded with source URLs. Each report stores the pricing snapshot used, so shared numbers stay reproducible even when prices change.',
  },
  {
    q: 'How accurate is the plain-English intake?',
    a: 'It extracts structure — it does not invent usage figures. Missing numbers stay blank and are flagged as needing your review. You confirm or edit everything before any calculation runs, and manual entry is always available.',
  },
];

/** Purely illustrative numbers, clearly labeled; not a measurement or quote. */
function SampleReport() {
  return (
    <aside
      aria-label="Illustrative report example"
      className="rounded-2xl border border-white/10 bg-ink-900/80 p-5 shadow-2xl shadow-black/30"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-500">
          Illustrative example
        </span>
        <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[11px] font-medium text-amber-200">
          sample data, not yours
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-slate-400">Current monthly spend</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white">$4,820</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Estimated optimized</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-signal-300">$3,410</p>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-white/5 bg-ink-950/60 p-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-400">Estimated monthly savings</span>
          <span className="font-mono text-lg font-semibold text-white">$1,410</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">≈ $16,920 annualized · 29.3%</p>
      </div>

      <div className="mt-5 space-y-3">
        {[
          { label: 'Routing', value: '$640', width: '45%' },
          { label: 'Batch', value: '$410', width: '29%' },
          { label: 'Caching', value: '$360', width: '26%' },
        ].map((bar) => (
          <div key={bar.label}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{bar.label}</span>
              <span className="font-mono text-slate-400">{bar.value}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-signal-500/70"
                style={{ width: bar.width }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-5 border-t border-white/5 pt-3 text-[11px] leading-5 text-slate-500">
        Includes the 20% Meterline committed-capacity assumption on the residual. Estimates are not
        guarantees.
      </p>
    </aside>
  );
}

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(45,212,191,0.10),transparent_70%)]"
        />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-signal-400/20 bg-signal-400/5 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-signal-300">
              LLM cost analysis · no credentials required
            </p>

            <h1 className="mt-6 max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl">
              Your LLM bill is hiding four savings levers.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
              TokenPilot turns a workload profile into a deterministic cost estimate: what you pay
              today, what the same work could cost with routing, caching, and batch processing — and
              exactly which assumptions produced the gap.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/workload"
                className="inline-flex items-center justify-center rounded-lg bg-signal-400 px-5 py-3 text-sm font-semibold text-ink-950 transition-colors hover:bg-signal-300"
              >
                Analyze a workload
              </Link>
              <Link
                to="/intake"
                className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 px-5 py-3 text-sm font-medium text-slate-100 transition-colors hover:border-white/20 hover:bg-white/10"
              >
                Describe it in plain English
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400">
              <li>No provider API keys</li>
              <li>No production changes</li>
              <li>Dated pricing sources</li>
              <li>Estimates, not promises</li>
            </ul>
          </div>

          <SampleReport />
        </div>
      </section>

      {/* Problem */}
      <section aria-labelledby="problem-heading" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">The problem</p>
          <h2 id="problem-heading" className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Cost decisions are spread across teams that don’t share a spreadsheet.
          </h2>
          <p className="mt-4 text-sm leading-7 text-slate-300 sm:text-base">
            Engineering ships features. Finance sees the invoice. Nobody owns the question: “which
            traffic actually needs the expensive model?” Most optimization advice is generic — your
            workload is not.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: 'Mixed traffic, one model',
              body: 'Classification jobs and long-form reasoning often run on the same flagship model because that is how the product grew.',
            },
            {
              title: 'Invisible reuse',
              body: 'Stable system prompts and RAG context repeat on every call. If they fit a provider cache, most teams never measure it.',
            },
            {
              title: 'Timing is unmanaged',
              body: 'Nightly enrichment and back-office jobs do not need real-time latency — but they are billed as if they do.',
            },
          ].map((item, i) => (
            <article key={item.title} className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
              <span className="font-mono text-xs text-slate-500">0{i + 1}</span>
              <h3 className="mt-2 text-base font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading" className="border-y border-white/5 bg-ink-900/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">How it works</p>
            <h2 id="how-heading" className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Three steps, one deterministic calculation.
            </h2>
          </div>

          <ol className="mt-10 grid gap-4 lg:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Describe the workload',
                body: 'Enter requests per month, token counts, task type, quality bar, and how much input repeats or can be batched. Prefer prose? The plain-English intake extracts the same fields for your review.',
              },
              {
                step: '02',
                title: 'Review the assumptions',
                body: 'Inferred fields are marked. Unknown numbers stay blank instead of being invented. You confirm the workload before any price is calculated.',
              },
              {
                step: '03',
                title: 'Read the math',
                body: 'A server-side engine applies optimizations in a fixed order, so no token is discounted twice. You get monthly and annual estimates, per-lever contributions, and a shareable report.',
              },
            ].map((item) => (
              <li key={item.step} className="rounded-xl border border-white/8 bg-ink-950/50 p-5">
                <span className="font-mono text-xs text-signal-400">{item.step}</span>
                <h3 className="mt-2 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Levers */}
      <section aria-labelledby="levers-heading" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">What gets modeled</p>
          <h2 id="levers-heading" className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Four levers, plus one clearly labeled assumption.
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {levers.map((lever) => (
            <article key={lever.name} className="rounded-xl border border-white/8 bg-ink-900/60 p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-white">{lever.name}</h3>
                <span className="rounded border border-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {lever.tag}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{lever.body}</p>
            </article>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[0.04] p-5">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-0.5 font-mono text-xs text-amber-300">
              !
            </span>
            <div>
              <h3 className="text-sm font-semibold text-amber-100">
                Meterline 20% committed-capacity discount — an assignment assumption
              </h3>
              <p className="mt-1 text-sm leading-6 text-amber-100/70">
                Results apply an additional 20% to the residual optimized cost to model a
                committed-capacity agreement. It is not an actual provider-wide discount and is not
                applied silently: every report labels it and stores the assumption.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Honesty */}
      <section aria-labelledby="honesty-heading" className="border-y border-white/5 bg-ink-900/40">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">Boundaries</p>
            <h2 id="honesty-heading" className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              What TokenPilot will not do.
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-300">
              Trust comes from clear limits. This product is deliberately narrow: analysis you can
              audit, not automation you have to babysit.
            </p>
          </div>

          <ul className="space-y-4">
            {[
              ['Connect to your provider account', 'No API keys, no OAuth, no billing access. Workloads are estimates you provide.'],
              ['Modify production traffic', 'No proxying, rerouting, or gateway changes. Recommendations are for your team to evaluate.'],
              ['Guarantee savings', 'Every number is an estimate. Routing and caching eligibility are documented assumptions you can challenge.'],
              ['Hide the Meterline assumption', 'The committed-capacity discount is labeled in the UI, the API response, and the exported report.'],
            ].map(([title, body]) => (
              <li key={title} className="flex gap-3 rounded-lg border border-white/5 bg-ink-950/40 p-4">
                <span aria-hidden="true" className="mt-0.5 text-signal-400">
                  ✓
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">{title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-400">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">Questions</p>
          <h2 id="faq-heading" className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Straight answers.
          </h2>
        </div>

        <div className="mt-8 max-w-3xl divide-y divide-white/5 border-y border-white/5">
          {faqs.map((faq) => (
            <details key={faq.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-slate-100">
                {faq.q}
                <span
                  aria-hidden="true"
                  className="text-slate-500 transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section aria-labelledby="cta-heading" className="border-t border-white/5">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center">
          <div>
            <h2 id="cta-heading" className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Start with the workload you already know.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Five minutes of input, a deterministic estimate, and a report you can share with
              finance or your platform team.
            </p>
          </div>
          <Link
            to="/workload"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-signal-400 px-5 py-3 text-sm font-semibold text-ink-950 transition-colors hover:bg-signal-300"
          >
            Analyze your LLM spend
          </Link>
        </div>
      </section>
    </div>
  );
}
