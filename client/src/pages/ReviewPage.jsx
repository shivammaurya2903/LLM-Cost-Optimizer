import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import ErrorSummary from '../components/intake/ErrorSummary.jsx';
import ReviewDraftNotes from '../components/intake/ReviewDraftNotes.jsx';
import ReviewLineCard from '../components/intake/ReviewLineCard.jsx';
import { usePricing } from '../hooks/usePricing.js';
import { api } from '../lib/api.js';
import {
  buildReviewLines,
  clearIntakeDraft,
  readIntakeDraft,
  validateReviewLines,
} from '../lib/intakeDraft.js';

function ReviewEmptyState() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">
        Review extraction
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
        Nothing to review yet.
      </h1>
      <p className="mt-4 text-sm leading-7 text-slate-300">
        A plain-English extraction saves its draft in this browser tab for review. There is no valid
        draft right now, so there is nothing to confirm and nothing was calculated. Start with a
        description, or enter the nine fields manually.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/intake"
          className="rounded-lg bg-signal-400 px-4 py-2.5 text-sm font-semibold text-ink-950 hover:bg-signal-300"
        >
          Start plain-English intake
        </Link>
        <Link
          to="/workload"
          className="rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-white/20 hover:bg-white/10"
        >
          Enter workload manually
        </Link>
      </div>
    </div>
  );
}

/**
 * @param {{
 *   draft: import('../lib/intakeDraft.js').IntakeDraft,
 *   savedAt: string
 * }} props
 */
function ReviewEditor({ draft, savedAt }) {
  const navigate = useNavigate();
  const pricing = usePricing();
  const [lines, setLines] = useState(() => buildReviewLines(draft));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const modelsByProvider = useMemo(() => {
    /** @type {Record<string, import('../lib/api.js').PricingModel[]>} */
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

  const canConfirm =
    catalogueReady &&
    validation.canConfirm &&
    validation.missingCount === 0 &&
    validation.errorCount === 0 &&
    lines.length > 0 &&
    !submitting;

  /**
   * A user edit is the only way a blank field gains a value. Editing a field
   * also removes its "inferred" provenance because the value is now the user's.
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
    setSubmitError('');
    if (!canConfirm) return;

    setSubmitting(true);
    try {
      const report = await api.createReport({
        intakeSource: 'llm_confirmed',
        workloadLines: validation.payload,
      });
      if (!report || typeof report.publicId !== 'string' || report.publicId === '') {
        throw new Error(
          'The server did not return a public report id. The report may not have been created; nothing was confirmed locally.',
        );
      }
      clearIntakeDraft();
      navigate(`/report/${report.publicId}`);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'The report could not be created. Your review values are still on this screen.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  let statusText = 'All nine fields are valid. Confirming sends them to the cost server.';
  if (pricing.status === 'loading') {
    statusText = 'Loading the model catalogue before confirmation is allowed…';
  } else if (pricing.status === 'error') {
    statusText = 'The model catalogue has not loaded. Retry it before confirming.';
  } else if (validation.missingCount > 0) {
    const label = `${validation.missingCount} field${
      validation.missingCount === 1 ? '' : 's'
    }`;
    statusText =
      validation.missingCount === 1
        ? `${label} still needs your input. Edit it to give it a value; nothing is filled in automatically.`
        : `${label} still need your input. Edit them to give them values; nothing is filled in automatically.`;
  } else if (validation.errorCount > 0) {
    statusText = `${validation.errorCount} field${
      validation.errorCount === 1 ? '' : 's'
    } contain invalid values. Fix ${validation.errorCount === 1 ? 'it' : 'them'} to continue.`;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">
            Review extraction
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Check every value before we calculate.
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            This is the extraction draft, not a result. Inferred values carry a badge, blanks carry a
            “Needs your input” marker, and no value is filled in for you. Confirmation is required
            before the cost engine runs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/intake"
            className="inline-flex rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-white/20 hover:bg-white/10"
          >
            Re-run plain-English intake
          </Link>
          <Link
            to="/workload"
            className="inline-flex rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-white/20 hover:text-white"
          >
            Enter workload manually
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <form onSubmit={handleSubmit} noValidate>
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
              title="The report was not created"
              message={submitError}
            />
          ) : null}

          <div className="mt-6 flex flex-col gap-3 border-t border-white/5 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-xs leading-5 text-slate-500">{statusText}</p>
            <button
              type="submit"
              disabled={!canConfirm}
              className="shrink-0 rounded-lg bg-signal-400 px-5 py-2.5 text-sm font-semibold text-ink-950 transition-colors hover:bg-signal-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Creating report…' : 'Confirm and calculate'}
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">Model catalogue</h2>
            {pricing.status === 'loading' ? (
              <p className="mt-2 text-xs leading-5 text-slate-400">Loading model list…</p>
            ) : null}
            {pricing.status === 'error' ? (
              <div className="mt-2">
                <p className="text-xs leading-5 text-rose-200">
                  {pricing.error || 'Could not load the model catalogue.'}
                </p>
                <button
                  type="button"
                  onClick={pricing.reload}
                  className="mt-2 rounded-md border border-white/10 px-3 py-1.5 text-xs text-slate-200 hover:border-white/20"
                >
                  Retry catalogue
                </button>
              </div>
            ) : null}
            {catalogueReady ? (
              <p className="mt-2 text-xs leading-5 text-slate-400">
                {pricing.models.length} models across the documented providers. Confirmation checks
                that each chosen model exists in this catalogue.
              </p>
            ) : null}
          </section>

          <ReviewDraftNotes draft={draft} savedAt={savedAt} />
        </aside>
      </div>
    </div>
  );
}

export default function ReviewPage() {
  const [stored] = useState(() => readIntakeDraft());

  if (!stored) return <ReviewEmptyState />;
  return <ReviewEditor draft={stored.draft} savedAt={stored.savedAt} />;
}
