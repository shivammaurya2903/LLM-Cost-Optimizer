import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Loader2 } from 'lucide-react';

import { publicIdSchema } from '@tokenpilot/shared';

import { EmptyState } from '../../components/common/empty-state.jsx';
import { PageHeader } from '../../components/common/page-header.jsx';
import ErrorSummary from '../../components/intake/ErrorSummary.jsx';
import ReviewDraftNotes from '../../components/intake/ReviewDraftNotes.jsx';
import ReviewLineCard from '../../components/intake/ReviewLineCard.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { usePricing } from '../../hooks/usePricing.js';
import { api } from '../../lib/api.js';
import {
  buildReviewLines,
  clearIntakeDraft,
  readIntakeDraft,
  validateReviewLines,
} from '../../lib/intakeDraft.js';
import { describeReportError } from '../../lib/intakeErrors.js';
import { recordReport } from '../../lib/reportHistory.js';

function ReviewEmptyState() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Review extraction"
        title="Check every value before we calculate."
        description="A review appears here after a plain-English extraction. Nothing is priced and no report is saved until you confirm every value."
      />
      <EmptyState
        icon={ClipboardList}
        title="Nothing to review yet."
        description={
          <>
            A plain-English extraction keeps its draft in this browser tab for review. There is no
            valid draft right now, so nothing was calculated and nothing was saved. Start with a
            description, or enter the nine fields manually.
          </>
        }
        action={
          <>
            <Button asChild>
              <Link to="/app/new/describe">Start plain-English intake</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/app/new">Enter workload manually</Link>
            </Button>
          </>
        }
      />
      <p className="text-center text-xs leading-5 text-subtle-foreground">
        Drafts are stored for this browser tab only. Clearing site data or opening a new tab removes
        them.
      </p>
    </div>
  );
}

/**
 * @param {{
 *   draft: import('../../lib/intakeDraft.js').IntakeDraft,
 *   savedAt: string
 * }} props
 */
function ReviewEditor({ draft, savedAt }) {
  const navigate = useNavigate();
  const pricing = usePricing();
  const [lines, setLines] = useState(() => buildReviewLines(draft));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(
    /** @type {{ title: string, message: string, code: string|null }|null} */ (null),
  );

  const modelsByProvider = useMemo(() => {
    /** @type {Record<string, import('../../lib/api.js').PricingModel[]>} */
    const grouped = {};
    for (const model of pricing.models) {
      if (!grouped[model.provider]) grouped[model.provider] = [];
      grouped[model.provider].push(model);
    }
    return grouped;
  }, [pricing.models]);

  const catalogueReady = pricing.status === 'ready';
  const validation = useMemo(
    () => validateReviewLines(lines, modelsByProvider, catalogueReady),
    [lines, modelsByProvider, catalogueReady],
  );
  const canConfirm = catalogueReady && validation.canConfirm && !submitting;
  const providerCount = new Set(pricing.models.map((model) => model.provider)).size;

  /**
   * A user edit is the only way a blank field gains a value. Editing a field
   * also removes its "inferred" provenance because the value is now the user's.
   * Changing provider clears a model that does not belong to the new provider.
   * @param {string} lineId
   * @param {string} field
   * @param {string} value
   */
  function updateField(lineId, field, value) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const next = { ...line, [field]: value };
        const nextMeta = { ...(line.fieldMeta ?? {}) };
        delete nextMeta[field];

        if (field === 'provider') {
          const nextModels = modelsByProvider[value] ?? [];
          if (next.modelId && !nextModels.some((model) => model.modelId === next.modelId)) {
            next.modelId = '';
            delete nextMeta.modelId;
          }
        }

        next.fieldMeta = nextMeta;
        return next;
      }),
    );
  }

  /** @param {import('react').FormEvent} event */
  async function handleSubmit(event) {
    event.preventDefault();
    if (!canConfirm) return;

    setSubmitError(null);
    setSubmitting(true);
    try {
      const response = await api.createReport({
        intakeSource: 'llm_confirmed',
        workloadLines: validation.payload,
      });

      const rawId =
        response && typeof response === 'object' ? response.publicId : undefined;
      const parsedId = publicIdSchema.safeParse(rawId);
      if (!parsedId.success) {
        throw new Error(
          'The server did not return a valid public report id. The report may still have been created; check Reports before submitting again.',
        );
      }

      try {
        recordReport(response.report ?? response, 'llm_confirmed');
      } catch {
        // Local history is a convenience; the report itself was created.
      }

      clearIntakeDraft();
      navigate(`/report/${parsedId.data}`);
    } catch (error) {
      setSubmitError(describeReportError(error));
    } finally {
      setSubmitting(false);
    }
  }

  let statusText = 'All nine fields per line are valid. Confirming sends them to the cost server.';
  if (pricing.status === 'loading') {
    statusText = 'Loading the model catalogue before confirmation is allowed…';
  } else if (pricing.status === 'error') {
    statusText = 'The model catalogue has not loaded, so confirmation is blocked.';
  } else if (validation.missingCount > 0) {
    statusText =
      validation.missingCount === 1
        ? '1 field still needs your input. Edit it to give it a value; nothing is filled in automatically.'
        : `${validation.missingCount} fields still need your input. Edit them to give them values; nothing is filled in automatically.`;
  } else if (validation.errorCount > 0) {
    statusText =
      validation.errorCount === 1
        ? '1 field contains an invalid value. Fix it to continue.'
        : `${validation.errorCount} fields contain invalid values. Fix them to continue.`;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Review extraction"
        title="Check every value before we calculate."
        description="This is the extraction draft, not a result. Inferred values carry a badge, blanks carry a “Needs your input” marker, and no value is filled in for you. Confirmation is required before the cost engine runs."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/app/new/describe">Re-run plain-English intake</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/app/new">Enter workload manually</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <form onSubmit={handleSubmit} noValidate className="min-w-0">
          <div className="space-y-4">
            {lines.map((line, index) => (
              <ReviewLineCard
                key={line.id}
                line={line}
                index={index}
                modelsForProvider={modelsByProvider[line.provider] ?? []}
                selectedModel={(modelsByProvider[line.provider] ?? []).find(
                  (model) => model.modelId === line.modelId,
                )}
                errors={validation.perLine[line.id]?.errors ?? {}}
                missing={validation.perLine[line.id]?.missing ?? []}
                catalogueReady={catalogueReady}
                onChange={(field, value) => updateField(line.id, field, value)}
              />
            ))}
          </div>

          {submitError ? (
            <ErrorSummary
              className="mt-6"
              title={submitError.title}
              message={submitError.message}
              code={submitError.code}
            />
          ) : null}

          <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-md">
              <p className="text-xs leading-5 text-muted-foreground">{statusText}</p>
              {pricing.status === 'error' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={pricing.reload}
                  className="mt-2"
                >
                  Retry catalogue
                </Button>
              ) : null}
            </div>
            <Button type="submit" disabled={!canConfirm} className="shrink-0">
              {submitting ? (
                <>
                  <Loader2 aria-hidden="true" className="animate-spin" />
                  Calculating…
                </>
              ) : (
                'Confirm and calculate'
              )}
            </Button>
          </div>
        </form>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Model catalogue</CardTitle>
              <CardDescription>
                Confirmation is checked against the active price catalogue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pricing.status === 'loading' ? (
                <div className="space-y-2" aria-busy="true">
                  <span className="sr-only">Loading the model catalogue…</span>
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ) : null}

              {pricing.status === 'error' ? (
                <div>
                  <p className="text-sm leading-6 text-danger">
                    {pricing.error || 'Could not load the model catalogue.'}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={pricing.reload}
                    className="mt-3"
                  >
                    Retry catalogue
                  </Button>
                </div>
              ) : null}

              {catalogueReady ? (
                <p className="text-sm leading-6 text-muted-foreground">
                  {pricing.models.length} model{pricing.models.length === 1 ? '' : 's'} across{' '}
                  {providerCount} provider{providerCount === 1 ? '' : 's'}. Confirmation checks that
                  each chosen model exists in this catalogue.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <ReviewDraftNotes draft={draft} savedAt={savedAt} />
        </aside>
      </div>
    </div>
  );
}

export default function ReviewPage() {
  useDocumentTitle('Review extraction');
  const [stored] = useState(() => readIntakeDraft());

  if (!stored) return <ReviewEmptyState />;
  return <ReviewEditor draft={stored.draft} savedAt={stored.savedAt} />;
}
