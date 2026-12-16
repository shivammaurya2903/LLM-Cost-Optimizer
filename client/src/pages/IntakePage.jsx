import { Link } from 'react-router-dom';

/**
 * Placeholder while the plain-English intake is implemented (Day 3 of the plan).
 * Manual entry is fully available and is the documented fallback.
 */
export default function IntakePage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">
        Plain-English intake
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
        Describe the workload. Review what we inferred.
      </h1>
      <p className="mt-4 text-sm leading-7 text-slate-300">
        This screen pairs a server-side LLM extraction with a strict schema and a mandatory review
        step. It never invents usage figures: unknown numbers stay blank, inferred fields are marked,
        and nothing is calculated until you confirm. The extraction service and review table are
        being wired up next; manual entry is available now and always remains the fallback.
      </p>

      <div className="mt-8 rounded-xl border border-white/8 bg-ink-900/60 p-5">
        <h2 className="text-base font-semibold text-white">Until then, enter the workload directly</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          The manual form covers the same fields the extraction produces, with validation and saved
          drafts.
        </p>
        <Link
          to="/workload"
          className="mt-4 inline-flex rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300"
        >
          Open workload input
        </Link>
      </div>
    </div>
  );
}
