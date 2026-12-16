import { confidenceLabel, inferenceSummary } from '../../lib/intakeDraft.js';

/**
 * Provenance badge for a value the extraction guessed. The confidence and
 * reason are available in the tooltip and in the accessible title text.
 * @param {{ meta: import('../../lib/intakeDraft.js').InferredFieldMeta|undefined }} props
 */
export default function InferredBadge({ meta }) {
  const confidence = confidenceLabel(meta);
  const summary = inferenceSummary(meta);

  return (
    <span
      title={summary || 'Inferred by the extraction'}
      className="inline-flex items-center gap-1 rounded-full border border-signal-400/30 bg-signal-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-signal-300"
    >
      <span>Inferred</span>
      {confidence ? (
        <span className="font-mono text-[10px] font-normal normal-case tracking-normal text-signal-200/80">
          {confidence}
        </span>
      ) : null}
    </span>
  );
}
