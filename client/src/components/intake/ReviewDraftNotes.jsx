/**
 * Preserves the extraction's own uncertainty: summary, open questions and
 * warnings. Nothing here is turned into a value or a calculation.
 * @param {{
 *   draft: import('../../lib/intakeDraft.js').IntakeDraft,
 *   savedAt: string
 * }} props
 */
export default function ReviewDraftNotes({ draft, savedAt }) {
  const followUpQuestions = draft.followUpQuestions ?? [];
  const warnings = draft.warnings ?? [];

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
        <h2 className="text-sm font-semibold text-white">Extraction, not calculation</h2>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          These fields are a draft produced from your description. Blanks stay blank, guessed values
          are labelled, and nothing is priced until you press “Confirm and calculate”.
        </p>
        <p className="mt-2 font-mono text-[11px] text-slate-500">
          Draft saved in this browser session.
        </p>
        <p className="sr-only">Draft timestamp: {savedAt}</p>
      </section>

      {draft.summary ? (
        <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
          <h2 className="text-sm font-semibold text-white">What the extraction understood</h2>
          <p className="mt-2 text-xs leading-5 text-slate-400">{draft.summary}</p>
        </section>
      ) : null}

      {followUpQuestions.length > 0 ? (
        <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
          <h2 className="text-sm font-semibold text-white">Questions still open</h2>
          <ul className="mt-2 list-disc space-y-2 pl-4 text-xs leading-5 text-slate-400">
            {followUpQuestions.map((question, index) => (
              <li key={index}>{question}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {warnings.length > 0 ? (
        <section className="rounded-xl border border-amber-300/20 bg-amber-300/[0.04] p-4">
          <h2 className="text-sm font-semibold text-amber-100">Extraction warnings</h2>
          <ul className="mt-2 list-disc space-y-2 pl-4 text-xs leading-5 text-amber-100/80">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
        <h2 className="text-sm font-semibold text-white">What happens on confirm</h2>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          The nine fields per line are sent to the cost engine, which recomputes everything from
          official price snapshots. Your description is not sent again and is not part of the
          report.
        </p>
      </section>
    </div>
  );
}
