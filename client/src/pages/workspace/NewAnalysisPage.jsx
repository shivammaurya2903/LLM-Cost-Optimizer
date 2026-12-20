import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Check, Loader2, Plus, Trash2 } from 'lucide-react';
import { LIMITS, OPTIMIZATION_LEVERS } from '@tokenpilot/shared/enums';

import { PageHeader } from '../../components/common/page-header.jsx';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Card } from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '../../components/ui/dialog.jsx';
import AnalyzerSidebar from '../../components/workload/AnalyzerSidebar.jsx';
import ModeTabs from '../../components/workload/ModeTabs.jsx';
import WorkloadLineCard from '../../components/workload/WorkloadLineCard.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { usePricing } from '../../hooks/usePricing.js';
import { api } from '../../lib/api.js';
import { loadPreferences } from '../../lib/preferences.js';
import { recordReport } from '../../lib/reportHistory.js';
import { DRAFT_STORAGE_KEY, newLine, percentToShare, readDraft } from '../../lib/workloadDraft.js';

const SAVE_MESSAGES = {
  idle: 'Draft autosaves in this browser',
  pending: 'Saving draft…',
  saved: 'Draft saved in this browser',
  error: 'Could not save the draft in this browser',
  cleared: 'Draft cleared from this browser',
};

const LEVER_LABELS = {
  routing: 'request routing',
  downgrade: 'model downgrade',
  caching: 'prompt caching',
  batch: 'batch pricing',
  meterline: 'Meterline scenario',
};

/** @returns {Record<string, boolean>} */
function initialDisabledLevers() {
  return Object.fromEntries(OPTIMIZATION_LEVERS.map((lever) => [lever, false]));
}

/**
 * Reads the saved draft once at mount. Falls back to one fresh line seeded from
 * the user's preferences when the stored envelope is missing or unusable.
 */
function readInitialState() {
  const preferences = loadPreferences();
  let restored = null;

  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) restored = readDraft(JSON.parse(raw));
  } catch {
    restored = null;
  }

  if (restored && restored.length > 0) {
    return { preferences, lines: restored, restored: true };
  }

  return {
    preferences,
    lines: [
      newLine({
        provider: preferences.defaultProvider,
        qualityRequirement: preferences.defaultQualityRequirement,
      }),
    ],
    restored: false,
  };
}

/** @param {unknown} value */
function toText(value) {
  return value === null || value === undefined ? '' : String(value);
}

/**
 * Normalizes a watched form value into the exact line shape written to
 * localStorage. Numeric inputs stay strings so drafts round-trip losslessly.
 * @param {Record<string, unknown>} line
 * @param {string|undefined} fallbackId
 */
function toDraftLine(line, fallbackId) {
  return {
    id: typeof line.id === 'string' && line.id ? line.id : fallbackId || '',
    provider: toText(line.provider),
    modelId: toText(line.modelId),
    requestsPerMonth: toText(line.requestsPerMonth),
    inputTokensPerRequest: toText(line.inputTokensPerRequest),
    outputTokensPerRequest: toText(line.outputTokensPerRequest),
    taskType: toText(line.taskType),
    qualityRequirement: toText(line.qualityRequirement),
    repeatedPrefixShare: toText(line.repeatedPrefixShare),
    batchEligibleShare: toText(line.batchEligibleShare),
  };
}

/** @param {{ count: number }} summary */
function ErrorSummaryAlert({ count }) {
  return (
    <Alert variant="destructive">
      <AlertCircle aria-hidden="true" />
      <div className="min-w-0">
        <AlertTitle>Your estimate was not calculated</AlertTitle>
        <AlertDescription>
          Fix {count} {count === 1 ? 'field' : 'fields'} before calculating. Nothing was sent to the
          server.
        </AlertDescription>
      </div>
    </Alert>
  );
}

export default function NewAnalysisPage() {
  useDocumentTitle('New analysis');
  const navigate = useNavigate();
  const pricing = usePricing();
  const [bootstrap] = useState(readInitialState);
  const { preferences, lines: initialLines } = bootstrap;
  const [meterlineOverride, setMeterlineOverride] = useState('');
  const [disabledLevers, setDisabledLevers] = useState(initialDisabledLevers);

  const form = useForm({
    mode: 'onTouched',
    defaultValues: { lines: initialLines },
  });
  const { control, formState, getValues, handleSubmit, reset, setValue, clearErrors, watch } = form;
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' });

  const [saveStatus, setSaveStatus] = useState(bootstrap.restored ? 'saved' : 'idle');
  const [errorSummary, setErrorSummary] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  const modelsByProvider = useMemo(() => {
    /** @type {Record<string, import('../../lib/api.js').PricingModel[]>} */
    const grouped = {};
    for (const model of pricing.models) {
      if (!grouped[model.provider]) grouped[model.provider] = [];
      grouped[model.provider].push(model);
    }
    return grouped;
  }, [pricing.models]);

  const firstModelFor = useCallback(
    (provider) => modelsByProvider[provider]?.[0]?.modelId ?? '',
    [modelsByProvider],
  );

  // Restored drafts may predate a catalogue choice; fill empties once it loads.
  useEffect(() => {
    if (pricing.status !== 'ready') return;
    const current = getValues('lines') ?? [];
    current.forEach((line, index) => {
      if (!line || line.modelId) return;
      const modelId = modelsByProvider[line.provider]?.[0]?.modelId;
      if (modelId) {
        setValue(`lines.${index}.modelId`, modelId, {
          shouldDirty: false,
          shouldTouch: false,
          shouldValidate: false,
        });
      }
    });
  }, [pricing.status, modelsByProvider, getValues, setValue]);

  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const saveTimerRef = useRef(null);
  const skipNextSaveRef = useRef(false);

  // Debounced autosave: persist only after real edits, never on first mount.
  // Pending edits are flushed synchronously on unmount/pagehide so a quick
  // reload or navigation cannot lose the last keystrokes.
  useEffect(() => {
    /** @type {Array<Record<string, unknown>>|null} */
    let pendingLines = null;

    /** @param {Array<Record<string, unknown>>} lines @param {boolean} updateStatus */
    const persistLines = (lines, updateStatus) => {
      const draftLines = lines.map((line, index) =>
        toDraftLine(line ?? {}, fieldsRef.current[index]?.id),
      );
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ version: 1, value: draftLines, savedAt: new Date().toISOString() }),
        );
        if (updateStatus) setSaveStatus('saved');
      } catch {
        if (updateStatus) setSaveStatus('error');
      }
    };

    /** @param {boolean} [updateStatus] */
    const flushPending = (updateStatus = true) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (!pendingLines) return;
      const lines = pendingLines;
      pendingLines = null;
      persistLines(lines, updateStatus);
    };

    const subscription = watch((values) => {
      if (!values?.lines || values.lines.length === 0) return;
      setErrorSummary((previous) => (previous ? null : previous));

      if (skipNextSaveRef.current) {
        skipNextSaveRef.current = false;
        pendingLines = null;
        return;
      }

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      pendingLines = /** @type {Array<Record<string, unknown>>} */ (values.lines);
      setSaveStatus('pending');

      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        if (!pendingLines) return;
        const lines = pendingLines;
        pendingLines = null;
        persistLines(lines, true);
      }, 250);
    });

    const handlePageHide = () => flushPending(true);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      subscription.unsubscribe();
      flushPending(false);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [watch]);

  const handleProviderChange = useCallback(
    (index, provider) => {
      setValue(`lines.${index}.provider`, provider, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true,
      });
      setValue(`lines.${index}.modelId`, firstModelFor(provider), {
        shouldDirty: true,
        shouldTouch: false,
        shouldValidate: false,
      });
      clearErrors([`lines.${index}.provider`, `lines.${index}.modelId`]);
    },
    [clearErrors, firstModelFor, setValue],
  );

  const handleAddLine = () => {
    if (fields.length >= LIMITS.maxWorkloadLines) return;
    append(
      newLine({
        provider: preferences.defaultProvider,
        modelId: firstModelFor(preferences.defaultProvider),
        qualityRequirement: preferences.defaultQualityRequirement,
      }),
    );
  };

  const handleRemoveLine = (index) => {
    remove(index);
    clearErrors();
  };

  const handleClearDraft = () => {
    skipNextSaveRef.current = true;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setClearDialogOpen(false);
    setSubmitError(null);
    setErrorSummary(null);
    clearErrors();
    reset({
      lines: [
        newLine({
          provider: preferences.defaultProvider,
          modelId: firstModelFor(preferences.defaultProvider),
          qualityRequirement: preferences.defaultQualityRequirement,
        }),
      ],
    });
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Storage can be disabled; the form still resets in memory.
    }
    setSaveStatus('cleared');
  };

  const handleInvalid = (errors) => {
    const lineErrors = errors?.lines;
    const entries =
      lineErrors && typeof lineErrors === 'object'
        ? Object.entries(lineErrors).filter(([key, value]) => /^\d+$/.test(key) && value)
        : [];

    let count = 0;
    let firstIndex = -1;
    let firstFieldName = null;

    for (const [key, value] of entries) {
      const names = Object.keys(/** @type {object} */ (value)).filter(
        (name) => /** @type {Record<string, unknown>} */ (value)[name],
      );
      if (names.length > 0 && firstIndex === -1) {
        firstIndex = Number(key);
        firstFieldName = names[0];
      }
      count += names.length;
    }

    setErrorSummary({ count: Math.max(count, 1) });

    if (firstIndex >= 0 && firstFieldName) {
      const targetId = `line-${fields[firstIndex]?.id}-${firstFieldName}`;
      requestAnimationFrame(() => {
        const element = document.getElementById(targetId);
        if (!element) return;
        element.scrollIntoView({ block: 'center', behavior: 'smooth' });
        element.focus({ preventScroll: true });
      });
    }
  };

  const handleSubmitValid = async (values) => {
    setSubmitError(null);
    setErrorSummary(null);

    if (pricing.status !== 'ready' || pricing.models.length === 0) {
      setSubmitError('The price catalogue is not ready yet. Retry from the sidebar, then calculate again.');
      return;
    }

    /** @type {number|undefined} */
    let meterlineValue;
    if (meterlineOverride.trim() !== '') {
      const parsed = Number(meterlineOverride);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        setSubmitError('The Meterline scenario percent must be between 0 and 100.');
        return;
      }
      meterlineValue = parsed;
    }
    const excludedLevers = OPTIMIZATION_LEVERS.filter((lever) => disabledLevers[lever]);

    try {
      /** @type {{
       *   intakeSource: 'manual',
       *   workloadLines: Array<Record<string, unknown>>,
       *   meterlineDiscountPercent?: number,
       *   disabledLevers?: string[],
       * }} */
      const payload = {
        intakeSource: 'manual',
        workloadLines: values.lines.map((line) => ({
          provider: line.provider,
          modelId: String(line.modelId).trim(),
          requestsPerMonth: Number(String(line.requestsPerMonth).trim()),
          inputTokensPerRequest: Number(String(line.inputTokensPerRequest).trim()),
          outputTokensPerRequest: Number(String(line.outputTokensPerRequest).trim()),
          taskType: line.taskType,
          qualityRequirement: line.qualityRequirement,
          repeatedPrefixShare: percentToShare(line.repeatedPrefixShare),
          batchEligibleShare: percentToShare(line.batchEligibleShare),
        })),
      };
      if (meterlineValue !== undefined) payload.meterlineDiscountPercent = meterlineValue;
      if (excludedLevers.length > 0) payload.disabledLevers = excludedLevers;

      const response = await api.createReport(payload);

      if (!response || typeof response.publicId !== 'string' || !response.publicId) {
        setSubmitError('The server returned no report link. Please try again.');
        return;
      }

      if (response.report) recordReport(response.report, 'manual');
      navigate(`/report/${response.publicId}`);
    } catch (error) {
      setSubmitError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not calculate savings. Please try again.',
      );
    }
  };

  const submitting = formState.isSubmitting;
  const catalogueReady = pricing.status === 'ready';
  const atLineLimit = fields.length >= LIMITS.maxWorkloadLines;
  const submitDisabled = submitting || !catalogueReady || pricing.models.length === 0;

  let submitHelper = 'The estimate is computed deterministically on the server from official prices.';
  if (submitting) {
    submitHelper = 'Calculating on the server…';
  } else if (pricing.status === 'loading') {
    submitHelper = 'Waiting for the model catalogue to load.';
  } else if (pricing.status === 'error') {
    submitHelper = 'The model catalogue could not load. Retry from the sidebar before calculating.';
  } else if (pricing.models.length === 0) {
    submitHelper = 'No models are available in the catalogue. Retry from the sidebar before calculating.';
  }

  return (
    <>
      <div className="space-y-6">
        <div>
          <PageHeader
            eyebrow="New analysis"
            title="Price your actual workload."
            description="Turn each workload line into a deterministic, server-side savings estimate built from official per-token prices. Nothing is priced in your browser."
          />
          <div className="mt-5">
            <ModeTabs />
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <form
            noValidate
            aria-label="Manual workload entry"
            className="space-y-4"
            onSubmit={handleSubmit(handleSubmitValid, handleInvalid)}
          >
            {errorSummary ? <ErrorSummaryAlert count={errorSummary.count} /> : null}

            <div className="space-y-4">
              {fields.map((field, index) => (
                <WorkloadLineCard
                  key={field.id}
                  control={control}
                  index={index}
                  fieldId={field.id}
                  lineCount={fields.length}
                  modelsByProvider={modelsByProvider}
                  pricingStatus={pricing.status}
                  disabled={submitting}
                  onRemove={handleRemoveLine}
                  onProviderChange={handleProviderChange}
                />
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="w-full justify-center border-dashed sm:w-auto"
                onClick={handleAddLine}
                disabled={atLineLimit || submitting}
                aria-describedby="workload-line-count"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add workload line
              </Button>
              <p
                id="workload-line-count"
                className="text-xs tabular-nums text-subtle-foreground sm:text-right"
              >
                {fields.length} of {LIMITS.maxWorkloadLines} lines
                {atLineLimit ? ' · maximum reached' : ''}
              </p>
            </div>

            <Card className="p-5">
              <details>
                <summary className="cursor-pointer text-sm font-medium text-foreground">
                  Optimization scenario options{' '}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="meterline-override"
                      className="text-sm font-medium text-foreground"
                    >
                      Meterline committed-capacity scenario (%)
                    </label>
                    <Input
                      id="meterline-override"
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      inputMode="decimal"
                      placeholder={`Default (${pricing.meterlineDiscountPercent ?? 20}%)`}
                      value={meterlineOverride}
                      onChange={(event) => setMeterlineOverride(event.target.value)}
                      disabled={submitting}
                    />
                    <p className="text-xs leading-5 text-muted-foreground">
                      Defaults to the deployment scenario (
                      {pricing.meterlineDiscountPercent ?? 20}%). Set 0 or disable below to exclude
                      it. This is a scenario assumption, not a provider-wide discount.
                    </p>
                  </div>

                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-foreground">
                      Exclude optimization levers
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {OPTIMIZATION_LEVERS.map((lever) => (
                        <label
                          key={lever}
                          className="flex items-center gap-2 text-sm capitalize text-foreground"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(disabledLevers[lever])}
                            onChange={(event) =>
                              setDisabledLevers((prev) => ({
                                ...prev,
                                [lever]: event.target.checked,
                              }))
                            }
                            disabled={submitting}
                            className="h-4 w-4 rounded border-border"
                          />
                          Disable {LEVER_LABELS[lever] ?? lever}
                        </label>
                      ))}
                    </div>
                    <p className="text-xs leading-5 text-muted-foreground">
                      Excluded levers contribute zero savings, and the report explains why. The
                      server still performs all pricing and calculations.
                    </p>
                  </fieldset>
                </div>
              </details>
            </Card>

            <Card className="p-5">
              <div className="space-y-4">
                {submitError ? (
                  <Alert variant="destructive">
                    <AlertCircle aria-hidden="true" />
                    <div className="min-w-0">
                      <AlertTitle>Could not calculate savings</AlertTitle>
                      <AlertDescription>{submitError}</AlertDescription>
                    </div>
                  </Alert>
                ) : null}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                    onClick={() => setClearDialogOpen(true)}
                    disabled={submitting}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Clear draft
                  </Button>
                  <Button type="submit" size="lg" disabled={submitDisabled} className="w-full sm:w-auto">
                    {submitting ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    Calculate estimated savings
                  </Button>
                </div>

                <div className="flex flex-col gap-1.5 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-muted-foreground">{submitHelper}</p>
                  <p
                    aria-live="polite"
                    className="flex items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    {saveStatus === 'saved' ? (
                      <Check className="size-3.5 text-success" aria-hidden="true" />
                    ) : saveStatus === 'error' ? (
                      <AlertCircle className="size-3.5 text-danger" aria-hidden="true" />
                    ) : null}
                    <span>{SAVE_MESSAGES[saveStatus]}</span>
                  </p>
                </div>
              </div>
            </Card>
          </form>

          <aside className="space-y-4 lg:sticky lg:top-20">
            <AnalyzerSidebar pricing={pricing} />
          </aside>
        </div>
      </div>

      <Dialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <DialogContent>
          <DialogTitle>Clear this draft?</DialogTitle>
          <DialogDescription>
            This removes the draft saved in this browser and resets the form to one empty line.
            Nothing has been sent to the server.
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="button" variant="destructive" onClick={handleClearDraft}>
              Clear draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
