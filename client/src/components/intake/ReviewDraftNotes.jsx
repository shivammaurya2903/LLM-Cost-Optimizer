import { AlertTriangle } from 'lucide-react';

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '../ui/alert.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card.jsx';
import { formatDateTime } from '../../lib/format.js';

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
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold tracking-tight">Extraction notes</CardTitle>
        <CardDescription>
          Draft saved <time dateTime={savedAt}>{formatDateTime(savedAt)}</time>. This is a draft
          from your description, not a calculation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {draft.summary ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              What the extraction understood
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{draft.summary}</p>
          </section>
        ) : null}

        {followUpQuestions.length > 0 ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Follow-up questions
            </h3>
            <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-sm leading-6 text-muted-foreground">
              {followUpQuestions.map((question, index) => (
                <li key={index}>{question}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {warnings.length > 0 ? (
          <Alert variant="warning">
            <AlertTriangle aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1">
              <AlertTitle>Extraction warnings</AlertTitle>
              <AlertDescription>
                <ul className="list-disc space-y-1 pl-4">
                  {warnings.map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
              </AlertDescription>
            </div>
          </Alert>
        ) : null}

        <p className="border-t border-border pt-3 text-xs leading-5 text-subtle-foreground">
          On confirm, only the nine fields per line are sent to the cost engine. Your description is
          not sent again and is not part of the report.
        </p>
      </CardContent>
    </Card>
  );
}
