import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';

import { LIMITS, intakeDraftSchema } from '@tokenpilot/shared';

import ErrorSummary from '../../components/intake/ErrorSummary.jsx';
import { PageHeader } from '../../components/common/page-header.jsx';
import ModeTabs from '../../components/workload/ModeTabs.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../../components/ui/card.jsx';
import { Label } from '../../components/ui/label.jsx';
import { Textarea } from '../../components/ui/textarea.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useLocalStorage } from '../../hooks/useLocalStorage.js';
import { api } from '../../lib/api.js';
import { writeIntakeDraft } from '../../lib/intakeDraft.js';
import { describeIntakeError } from '../../lib/intakeErrors.js';

const INTAKE_TEXT_STORAGE_KEY = 'tokenpilot.intakeText.v1';

const SAMPLE_DESCRIPTION =
  'We run about 120,000 support-chat requests a month on GPT-6.2 Sol. Each request sends roughly 1,800 prompt tokens and generates about 450 tokens. Replies must stay high quality. About 40% of the prompt repeats a fixed policy prefix, and roughly 20% of requests could tolerate batch processing.';

/**
 * Restores only a version-1 envelope containing a string. Anything else is
 * ignored so a corrupt draft never crashes the form.
 * @param {unknown} stored
 * @returns {string|null}
 */
function readStoredText(stored) {
  if (!stored || typeof stored !== 'object') return null;
  const envelope = /** @type {{ version?: unknown, value?: unknown }} */ (stored);
  if (envelope.version !== 1 || typeof envelope.value !== 'string') return null;
  return envelope.value;
}

/**
 * Pulls the draft out of either an envelope (`{ draft }`) or a direct draft
 * response, then validates it with the shared strict schema.
 * @param {unknown} payload
 * @returns {import('../../lib/intakeDraft.js').IntakeDraft|null}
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

const NEXT_STEPS = [
  'Your description goes to the server-side extraction model. The API key never reaches this browser.',
  'You review every extracted value. Blanks stay empty and inferred values carry a badge.',
  'Nothing is priced or saved as a report until you confirm the review.',
];

export default function IntakePage() {
  useDocumentTitle('Plain-English intake');

  const navigate = useNavigate();
  const [text, setText] = useLocalStorage(INTAKE_TEXT_STORAGE_KEY, '', readStoredText);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(
    /** @type {{ title: string, message: string, code: string|null }|null} */ (null),
  );

  const trimmed = text.trim();
  const tooShort = trimmed.length < LIMITS.intakeTextMin;
  const tooLong = text.length > LIMITS.intakeTextMax || trimmed.length > LIMITS.intakeTextMax;
  const canSubmit = !submitting && !tooShort && !tooLong;
  const overBy = Math.max(0, Math.max(text.length, trimmed.length) - LIMITS.intakeTextMax);

  let helperText =
    'Extraction needs a review: we show every extracted and inferred value before anything is priced.';
  if (tooLong) {
    helperText = `Shorten by ${overBy.toLocaleString(
      'en-US',
    )} character${overBy === 1 ? '' : 's'} to fit the ${LIMITS.intakeTextMax.toLocaleString(
      'en-US',
    )}-character limit.`;
  } else if (tooShort) {
    helperText = `Add at least ${LIMITS.intakeTextMin} characters (${Math.max(
      0,
      LIMITS.intakeTextMin - trimmed.length,
    )} more) before extracting.`;
  }

  /** @param {import('react').ChangeEvent<HTMLTextAreaElement>} event */
  function handleTextChange(event) {
    setText(event.target.value);
    if (error) setError(null);
  }

  function fillExample() {
    setText(SAMPLE_DESCRIPTION);
    setError(null);
  }

  /** @param {import('react').FormEvent} event */
  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) return;

    const value = trimmed;
    setError(null);
    setSubmitting(true);
    try {
      const payload = await api.extractIntake(value);
      const draft = readExtractionResponse(payload);
      if (!draft) {
        setError(describeIntakeError('LLM_INVALID_RESPONSE'));
        return;
      }
      if (!writeIntakeDraft(draft)) {
        setError(describeIntakeError('STORAGE_UNAVAILABLE'));
        return;
      }
      navigate('/app/review');
    } catch (submitError) {
      setError(describeIntakeError(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI workload intake"
        title="Describe the workload. Review what we extracted."
        description="Write what you run in plain English. The server extracts a structured draft; blanks stay blank and guesses are labeled. Nothing is calculated until you review and confirm every value."
        actions={
          <Button asChild variant="outline">
            <Link to="/app/new">Enter workload manually</Link>
          </Button>
        }
      />

      <ModeTabs />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <form onSubmit={handleSubmit} noValidate className="min-w-0">
          <Card>
            <CardContent className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft">
                    <Sparkles aria-hidden="true" className="size-4 text-primary" />
                  </span>
                  <Label htmlFor="intake-text" className="text-sm font-semibold">
                    Your description
                  </Label>
                </div>
                <p
                  id="intake-text-count"
                  aria-live="polite"
                  className={`font-mono text-xs ${
                    tooLong ? 'text-danger' : 'text-subtle-foreground'
                  }`}
                >
                  {text.length.toLocaleString('en-US')} /{' '}
                  {LIMITS.intakeTextMax.toLocaleString('en-US')} characters
                  {tooLong ? ' — over the limit' : ''}
                </p>
              </div>

              <Textarea
                id="intake-text"
                className="mt-3 min-h-44 resize-y leading-6"
                rows={8}
                maxLength={LIMITS.intakeTextMax}
                value={text}
                onChange={handleTextChange}
                placeholder="Example: we run about 120,000 support-chat requests a month on GPT-6.2 Sol. Each request sends roughly 1,800 prompt tokens and generates about 450 tokens. Replies must stay high quality, and about 40% of the prompt repeats a fixed policy prefix."
                aria-required="true"
                aria-describedby="intake-text-hint intake-text-count"
              />

              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <p
                  id="intake-text-hint"
                  className={`text-xs leading-5 ${
                    tooLong ? 'text-danger' : 'text-muted-foreground'
                  }`}
                >
                  {helperText}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={fillExample}
                  className="shrink-0 self-start"
                >
                  Fill in an example
                </Button>
              </div>
            </CardContent>

            <CardFooter className="flex-col items-stretch gap-4 px-5 py-4 sm:px-6">
              {error ? (
                <ErrorSummary
                  title={error.title}
                  message={error.message}
                  code={error.code}
                />
              ) : null}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-subtle-foreground">
                  Manual entry is always available and uses the same cost engine.
                </p>
                <Button type="submit" disabled={!canSubmit} className="shrink-0">
                  {submitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="animate-spin" />
                      Extracting…
                    </>
                  ) : (
                    'Extract workload for review'
                  )}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </form>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>What happens next</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {NEXT_STEPS.map((step, index) => (
                  <li key={step} className="flex gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary"
                    >
                      {index + 1}
                    </span>
                    <span className="text-sm leading-6 text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>No invented usage figures</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-6 text-muted-foreground">
                The extraction may leave numbers, models, or task types blank when your description
                does not say. It never fills them with defaults, and this screen never guesses on
                your behalf.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Prefer to type the numbers?</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-6 text-muted-foreground">
                The manual form covers the same nine fields with validation and a saved draft.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link to="/app/new">Open manual input</Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
