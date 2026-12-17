import { Sparkles } from 'lucide-react';

import { Badge } from '../ui/badge.jsx';
import { confidenceLabel, inferenceSummary } from '../../lib/intakeDraft.js';

/**
 * Provenance badge for a value the extraction guessed. The confidence and
 * reason are available in the tooltip and in the accessible label.
 * @param {{ meta: import('../../lib/intakeDraft.js').InferredFieldMeta|undefined }} props
 */
export default function InferredBadge({ meta }) {
  const summary = inferenceSummary(meta);
  const confidence = confidenceLabel(meta);
  const percent =
    meta && typeof meta.confidence === 'number' && Number.isFinite(meta.confidence)
      ? `${Math.round(meta.confidence * 100)}%`
      : null;

  return (
    <Badge
      variant="teal"
      title={summary || 'Inferred by the extraction'}
      aria-label={
        summary || 'Inferred value. Check it before confirming; nothing is calculated automatically.'
      }
      className="gap-1 px-1.5 font-medium"
    >
      <Sparkles aria-hidden="true" className="size-3" />
      <span>Inferred</span>
      {percent ? (
        <span className="font-normal opacity-80" title={confidence ?? undefined}>
          {percent}
        </span>
      ) : null}
    </Badge>
  );
}
