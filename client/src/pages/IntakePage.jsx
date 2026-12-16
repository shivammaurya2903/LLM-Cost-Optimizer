import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { LIMITS, intakeDraftSchema } from '@tokenpilot/shared';

import ErrorSummary from '../components/intake/ErrorSummary.jsx';
import FormField, { inputClass } from '../components/FormField.jsx';
import { ApiError, api } from '../lib/api.js';
import { writeIntakeDraft } from '../lib/intakeDraft.js';

/**
 * Maps API error codes to actionable, code-specific copy. The manual fallback
 * is always visible alongside this message.
 * @param {unknown} error
 * @returns {{ title: string, message: string, code: string|null }}
 */
function describeIntakeError(error) {
  const code = error instanceof ApiError ? error.code : null;

  switch (code) {
    case 'LLM_TIMEOUT':
      return {
        title: 'The extraction timed out',
        message:
          'The extraction service did not finish in time, so nothing was saved. Try again, or enter the workload manually.',
        code,
      };
    case 'LLM_INVALID_RESPONSE':
      return {
        title: 'The extraction returned an unusable draft',
        message:
          'The response could not be validated against the review contract, so nothing was saved. Enter the workload manually or try again.',
        code,
      };
    case 'BUDGET_EXHAUSTED':
      return {
        title: 'The daily extraction budget is exhausted',
        message:
          'Plain-English extraction is paused until the budget resets. Manual workload entry is still available and fully supported.',
        code,
      };
    case 'LLM_NOT_CONFIGURED':
      return {
        title: 'Plain-English extraction is not available',
        message:
          'The server has no extraction provider configured. Enter the workload manually; the same nine fields are supported.',
        code,
      };
    case 'LLM_UPSTREAM_ERROR':
      return {
        title: 'The extraction provider failed',
        message:
          'The upstream provider returned an error, so nothing was saved. Try again in a moment, or use manual entry.',
        code,
      };
    case 'RATE_LIMITED':
      return {
        title: 'Too many extraction requests',
        message:
          'The intake endpoint is rate limited. Wait a few minutes, or enter the workload manually now.',
        code,
      };
    case 'NETWORK_ERROR':
      return {
        title: 'Could not reach the TokenPilot API',
        message:
          'Check that the server is running and try again. Your description stays on this screen; manual entry is also available.',
        code,
      };
    default:
      return {
        title: 'The extraction failed',
        message:
          error instanceof Error
            ? error.message
            : 'Something went wrong while extracting the workload. Try again or enter it manually.',
        code,
      };
  }
}

/**
 * Pulls the draft out of either an envelope (`{ draft }`) or a direct draft
 * response, then validates it with the shared strict schema.
 * @param {unknown} payload
 * @returns {import('../lib/intakeDraft.js').IntakeDraft|null}
 */
function readExtractionResponse(payload) {
  const candidate =
    payload && typeof payload === 'object' && 'draft' in payload
      ? /** @type {{ draft?: unknown }} */ (payload).draft
      : payload;
  const parsed = intakeDraftSchema.safeParse(candidate);
  if (!parsed.success || parsed.data.workloads.length === 0) return null;
  return parsed.data;
}

export default function IntakePage() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(
    /** @type {{ title: string, message: string, code: string|null }|null} */ (null),
  );

  const trimmed = text.trim();
  const tooShort = trimmed.length < LIMITS.intakeTextMin;
  const tooLong = text.length > LIMITS.intakeTextMax || trimmed.length > LIMITS.intakeTextMax;
  const canSubmit = !submitting && !tooShort && !tooLong;

  /** @param {import('react').FormEvent} event */
  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setSubmitting(true);
    try {
      const payload = await api.extractIntake(trimmed);
      const draft = readExtractionResponse(payload);
      if (!draft) {
        setError({
          title: 'The extraction returned an unusable draft',
          message:
            'The response could not be validated against the review contract, so nothing was saved. Enter the workload manually or try again.',
          code: 'LLM_INVALID_RESPONSE',
        });
        return;
      }
      if (!writeIntakeDraft(draft)) {
        setError({
          title: 'The draft could not be saved in this browser',
          message:
            'Session storage is unavailable, so there is nothing to review. Allow site storage and try again, or enter the workload manually.',
          code: 'STORAGE_UNAVAILABLE',
        });
        return;
      }
      navigate('/review');
    } catch (submitError) {
      setError(describeIntakeError(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-signal-400">
            Plain-English intake
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Describe the workload. Review what we extracted.
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            Write what you run in plain English. The server extracts a structured draft; blanks stay
            blank and guesses are labelled. Nothing is calculated until you review and confirm every
            value on the next screen.
          </p>
        </div>
        <Link
          to="/workload"
          className="inline-flex shrink-0 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-white/20 hover:bg-white/10"
        >
          Enter workload manually
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <form onSubmit={handleSubmit} noValidate>
          <div className="rounded-xl border border-white/8 bg-ink-900/60 p-4 sm:p-5">
            <FormField
              id="intake-text"
              label="Describe your workload"
              hint={`${LIMITS.intakeTextMin}–${LIMITS.intakeTextMax.toLocaleString(
                'en-US',
              )} characters. Include provider or model if you know them, monthly request volume, tokens per request, task type, and quality needs.`}
            >
              <textarea
                id="intake-text"
                className={`${inputClass} min-h-44 resize-y leading-6`}
                rows={8}
                maxLength={LIMITS.intakeTextMax}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Example: We run about 120,000 support-chat requests a month on GPT-6.2 Sol. Each request sends roughly 1,800 prompt tokens and generates about 450 tokens. Replies must stay high quality. About 40% of the prompt repeats a fixed policy prefix."
                aria-describedby="intake-text-hint intake-text-count"
                aria-required="true"
              />
            </FormField>

            <p
              id="intake-text-count"
              className={`mt-1.5 text-right font-mono text-xs ${
                tooLong ? 'text-rose-300' : 'text-slate-500'
              }`}
              aria-live="polite"
            >
              {text.length.toLocaleString('en-US')} /{' '}
              {LIMITS.intakeTextMax.toLocaleString('en-US')} characters
              {tooLong ? ' — over the limit' : ''}
            </p>

            <p className="mt-3 text-xs leading-5 text-slate-500">
              {tooShort && !tooLong
                ? `Add at least ${LIMITS.intakeTextMin} characters (${Math.max(
                    0,
                    LIMITS.intakeTextMin - trimmed.length,
                  )} more) before extracting.`
                : 'Extraction requires review: extracted and inferred values are shown on the next screen before anything is priced.'}
            </p>

            {error ? (
              <ErrorSummary
                className="mt-5"
                title={error.title}
                message={error.message}
                code={error.code}
              />
            ) : null}

            <div className="mt-6 flex flex-col gap-3 border-t border-white/5 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-slate-500">
                Manual entry is always available and uses the same cost engine.
              </p>
              <button
                type="submit"
                disabled={!canSubmit}
                className="rounded-lg bg-signal-400 px-5 py-2.5 text-sm font-semibold text-ink-950 transition-colors hover:bg-signal-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Extracting…' : 'Extract workload for review'}
              </button>
            </div>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">What happens next</h2>
            <ol className="mt-2 list-decimal space-y-2 pl-4 text-xs leading-5 text-slate-400">
              <li>Your text is sent to the server-side extraction model; the API key never reaches this browser.</li>
              <li>You review every extracted line. Blanks stay empty and inferred values carry a badge.</li>
              <li>Nothing is priced or saved as a report until you confirm the review.</li>
            </ol>
          </section>

          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">No invented usage figures</h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              The extraction may leave numbers, models or task types blank when your description
              does not say. It never fills them with defaults, and this screen never guesses on your
              behalf.
            </p>
          </section>

          <section className="rounded-xl border border-white/8 bg-ink-900/60 p-4">
            <h2 className="text-sm font-semibold text-white">Prefer to type the numbers?</h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              The manual form covers the same nine fields with validation and a saved draft.
            </p>
            <Link
              to="/workload"
              className="mt-3 inline-flex rounded-md border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-white/20"
            >
              Open manual workload input
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
