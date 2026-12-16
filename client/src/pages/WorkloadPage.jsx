import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { LIMITS, workloadLineInputSchema } from '@tokenpilot/shared';

import WorkloadLineCard from '../components/WorkloadLineCard.jsx';
import { useLocalStorage } from '../hooks/useLocalStorage.js';
import { usePricing } from '../hooks/usePricing.js';
import { api } from '../lib/api.js';
import {
  DRAFT_STORAGE_KEY,
  newLine,
  percentToShare,
  readDraft,
} from '../lib/workloadDraft.js';

/**
 * @param {import('../lib/workloadDraft.js').WorkloadLine[]} lines
 * @param {Record<string, import('../lib/api.js').PricingModel[]>} modelsByProvider
 */
function validateLines(lines, modelsByProvider) {
  /** @type {Record<string, Record<string, string>>} */
  const fieldErrors = {};
  /** @type {Array<Record<string, unknown>>} */
  const payload = [];
  let errorCount = 0;

  const labels = {
    requestsPerMonth: 'requests per month',
    inputTokensPerRequest: 'input tokens per request',
    outputTokensPerRequest: 'output tokens per request',
    repeatedPrefixShare: 'repeated-prefix share',
    batchEligibleShare: 'batch-eligible share',
  };

  for (const line of lines) {
    /** @type {Record<string, string>} */
    const errors = {};

    for (const field of Object.keys(labels)) {
      const raw = String(/** @type {any} */ (line)[field]).trim();
      if (raw === '') {
        errors[field] = `Enter ${labels[field]} (use 0 if it truly does not apply).`;
        continue;
      }
      const numeric = Number(raw);
      if (!Number.isFinite(numeric)) {
        errors[field] = 'Enter a number.';
        continue;
      }
      if (field === 'repeatedPrefixShare' || field === 'batchEligibleShare') {
        if (numeric < 0 || numeric > 100) {
          errors[field] = 'Enter a percentage between 0 and 100.';
        }
      } else if (!Number.isInteger(numeric) || numeric < 0) {
        errors[field] = 'Enter a whole number (0 or more).';
      }
    }

    const candidate = {
      provider: line.provider,
      modelId: line.modelId,
      requestsPerMonth: Number(line.requestsPerMonth),
      inputTokensPerRequest: Number(line.inputTokensPerRequest),
      outputTokensPerRequest: Number(line.outputTokensPerRequest),
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: percentToShare(line.repeatedPrefixShare),
      batchEligibleShare: percentToShare(line.batchEligibleShare),
    };

    const parsed = workloadLineInputSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? '');
        if (field && !errors[field]) {
          errors[field] = `Check the ${labels[field] || 'field'} value.`;
        }
      }
    }

    const providerModels = modelsByProvider[line.provider] ?? [];
    if (line.modelId && !providerModels.some((model) => model.modelId === line.modelId)) {
      errors.modelId = 'Choose a model from the current price catalogue.';
    }

    if (Object.keys(errors).length > 0) {
      fieldErrors[line.id] = errors;
      errorCount += Object.keys(errors).length;
    }
    payload.push(parsed.success ? parsed.data : /** @type {Record<string, unknown>} */ (candidate));
  }

  return { fieldErrors, payload, errorCount };
}

export default function WorkloadPage() {
  const navigate = useNavigate();
  const pricing = usePricing();
  const [lines, setLines, clearDraft] = useLocalStorage(
    DRAFT_STORAGE_KEY,
    [newLine()],
    readDraft,
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const modelsByProvider = useMemo(() => {
    /** @type {Record<string, import('../lib/api.js').PricingModel[]>} */
    const grouped = {};
    for (const model of pricing.models) {
      if (!grouped[model.provider]) grouped[model.provider] = [];
      grouped[model.provider].push(model);
    }
    return grouped;
  }, [pricing.models]);

  // Fill empty model selections once the catalogue is available. Never replaces
  // a model the user already picked.
  const pricingReady = pricing.status === 'ready';
  useEffect(() => {
    if (!pricingReady) return;
    setLines((prev) =>
      prev.map((line) => {
        if (line.modelId) return line;
        const first = modelsByProvider[line.provider]?.[0];
        return first ? { ...line, modelId: first.modelId } : line;
      }),
    );
  }, [pricingReady, modelsByProvider, setLines]);

  /** @param {string} lineId @param {string} field @param {string} value */
  function updateField(lineId, field, value) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        if (field === 'provider') {
          const first = modelsByProvider[value]?.[0];
          return { ...line, provider: value, modelId: first ? first.modelId : '' };
        }
        return { ...line, [field]: value };
      }),
    );

    setFieldErrors((prev) => {
      const lineErrors = prev[lineId];
      if (!lineErrors) return prev;
      const nextLineErrors = { ...lineErrors };
      delete nextLineErrors[field];
      if (field === 'provider') delete nextLineErrors.modelId;
      return { ...prev, [lineId]: nextLineErrors };
    });
    setFormError('');
  }

  function addLine() {
    if (lines.length >= LIMITS.maxWorkloadLines) return;
    const first = modelsByProvider.openai?.[0];
    setLines((prev) => [...prev, newLine({ modelId: first ? first.modelId : '' })]);
  }

  /** @param {string} lineId */
  function removeLine(lineId) {
    setLines((prev) => prev.filter((line) => line.id !== lineId));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
  }

  function resetDraft() {
    setLines([newLine()]);
    setFieldErrors({});
    setFormError('');
    clearDraft();
  }

  /** @param {import('react').FormEvent} event */
  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    if (pricing.status !== 'ready') {
      setFormError('The model catalogue has not loaded. Retry the catalogue and submit again.');
      return;
    }

    const { fieldErrors: nextErrors, payload, errorCount } = validateLines(
      lines,
      modelsByProvider,
    );

    if (errorCount > 0) {
      setFieldErrors(nextErrors);
      setFormError(
        `Fix ${errorCount} field${errorCount === 1 ? '' : 's'} before calculating. Nothing was sent to the server.`,
      );
      const firstLine = lines.find((line) => nextErrors[line.id]);
      if (firstLine) {
        const firstField = Object.keys(nextErrors[firstLine.id])[0];
        const element = document.getElementById(`line-${firstLine.id}-${firstField}`);
        if (element instanceof HTMLElement) element.focus();
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const report = await api.createReport({
        intakeSource: 'manual',
        workloadLines: payload,
      });
      navigate(`/report/${report.publicId}`);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'The report could not be created. Your draft is still saved.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const totalFieldErrors = Object.values(fieldErrors).reduce(
    (sum, errors) => sum + Object.keys(errors).length,
    0,
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">
            Manual workload input
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Price your actual workload.
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            One line per workload profile. The server recomputes everything from official prices —
            nothing you type here is used as a price or a verified invoice figure.
          </p>
        </div>
        <Link
          to="/intake"
          className="inline-flex shrink-0 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-white/20 hover:bg-white/10"
        >
          Prefer plain English?
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <form onSubmit={handleSubmit} noValidate>
          <div className="space-y-4">
            {lines.map((line, index) => (
              <WorkloadLineCard
                key={line.id}
                line={line}
                index={index}
                modelsForProvider={modelsByProvider[line.provider] ?? []}
                selectedModel={
                  (modelsByProvider[line.provider] ?? []).find(
                    (model) => model.modelId === line.modelId,
                  ) ?? undefined
                }
                errors={fieldErrors[line.id] ?? {}}
                canRemove={lines.length > 1}
                onChange={(field, value) => updateField(line.id, field, value)}
                onRemove={() => removeLine(line.id)}
              />
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={addLine}
              disabled={lines.length >= LIMITS.maxWorkloadLines}
              className="rounded-lg border border-dashed border-white/15 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-signal-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              + Add workload line
            </button>
            <p className="text-xs text-slate-500">
              {lines.length} of {LIMITS.maxWorkloadLines} lines
            </p>
          </div>

          {formError ? (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-rose-400/25 bg-rose-400/[0.06] px-4 py-3 text-sm leading-6 text-rose-100"
            >
              {formError}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-3 border-t border-white/5 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-slate-500">
              Your draft is saved in this browser only. {totalFieldErrors > 0 ? 'Some fields need attention.' : ''}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={resetDraft}
                className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-white/20 hover:text-white"
              >
                Clear draft
              </button>
              <button
                type="submit"
                disabled={submitting || pricing.status !== 'ready'}
                className="rounded-lg bg-signal-400 px-5 py-2.5 text-sm font-semibold text-ink-950 transition-colors hover:bg-signal-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Calculating…' : 'Calculate estimated savings'}
              </button>
            </div>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">Price catalogue</h2>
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
            {pricing.status === 'ready' ? (
              <p className="mt-2 text-xs leading-5 text-slate-400">
                {pricing.models.length} models across six providers. Prices are dated snapshots from
                official provider pages; the report stores the snapshot it used.
              </p>
            ) : null}
          </section>

          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">What the estimate assumes</h2>
            <ul className="mt-2 space-y-2 text-xs leading-5 text-slate-400">
              <li>Routing eligibility depends on task type and quality bar (documented matrix).</li>
              <li>Caching applies only where a cached-input price is documented.</li>
              <li>Batch applies only where batch pricing is documented; it is not stacked with caching.</li>
              <li>The 20% Meterline discount is an assignment assumption, applied to the residual.</li>
            </ul>
          </section>

          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">Privacy</h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              No provider credentials are requested. Public reports hide your email, company, and
              any internal identifiers. Estimates are not guarantees.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
