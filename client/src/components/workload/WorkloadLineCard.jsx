import { Controller, useWatch } from 'react-hook-form';
import { AlertCircle, ChevronDown, Trash2 } from 'lucide-react';
import {
  LIMITS,
  PROVIDERS,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPES,
  TASK_TYPE_LABELS,
} from '@tokenpilot/shared/enums';

import { Button } from '../ui/button.jsx';
import { Card } from '../ui/card.jsx';
import { Input } from '../ui/input.jsx';
import { Label } from '../ui/label.jsx';
import { cn } from '../../lib/cn.js';
import { formatDate } from '../../lib/format.js';

const TIER_LABELS = {
  flagship: 'Flagship',
  mid: 'Mid tier',
  small: 'Small',
};

const WHOLE_NUMBER_MESSAGE = 'Enter a whole number (0 or more).';
const PERCENT_MESSAGE = 'Enter a percentage between 0 and 100.';
const MODEL_MESSAGE = 'Choose a model from the current catalogue.';
const QUALITY_HINT = 'Stricter bars reduce routing eligibility.';

const REQUESTS_LIMIT_LABEL = LIMITS.maxRequestsPerMonth.toLocaleString('en-US');
const TOKENS_LIMIT_LABEL = LIMITS.maxTokensPerRequest.toLocaleString('en-US');

/**
 * @param {string} emptyMessage
 * @param {number} max
 * @param {string} maxLabel
 */
function wholeNumberRule(emptyMessage, max, maxLabel) {
  return {
    validate: (raw) => {
      const text = raw === null || raw === undefined ? '' : String(raw).trim();
      if (text === '') return emptyMessage;
      const value = Number(text);
      if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
        return WHOLE_NUMBER_MESSAGE;
      }
      if (value > max) return `Enter ${maxLabel} or less.`;
      return true;
    },
  };
}

/** @param {string} [emptyMessage] */
function percentRule(emptyMessage = 'Enter a percentage (0–100).') {
  return {
    validate: (raw) => {
      const text = raw === null || raw === undefined ? '' : String(raw).trim();
      if (text === '') return emptyMessage;
      const value = Number(text);
      if (!Number.isFinite(value) || value < 0 || value > 100) return PERCENT_MESSAGE;
      return true;
    },
  };
}

/**
 * Lightweight native select styled to match the design system. Native controls
 * are keyboard/screen-reader friendly and avoid shipping a large popover
 * runtime on the most important form page.
 * @param {{
 *   id: string,
 *   value: string,
 *   onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void,
 *   onBlur?: () => void,
 *   disabled?: boolean,
 *   hint?: string,
 *   error?: string,
 *   children: React.ReactNode,
 * }} props
 */
function NativeSelect({ id, value, onChange, onBlur, disabled, hint, error, children }) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
        className={cn(
          'flex h-9 w-full min-w-0 appearance-none rounded-md border border-input bg-card px-3 py-2 pr-9 text-sm text-foreground shadow-xs transition-colors outline-none',
          'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
          'aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20',
          'disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70',
        )}
        {...fieldAria(id, hint, error)}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}

/**
 * @param {readonly string[]} values
 * @param {string} message
 */
function enumRule(values, message) {
  return {
    validate: (value) =>
      value && values.includes(value) ? true : message,
  };
}

function describedBy(id, hint, error) {
  const ids = [];
  if (hint) ids.push(`${id}-hint`);
  if (error) ids.push(`${id}-error`);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

/**
 * ARIA wiring shared by inputs and select triggers.
 * @param {string} id
 * @param {string|undefined} hint
 * @param {string|undefined} error
 */
function fieldAria(id, hint, error) {
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, hint, error),
  };
}

/**
 * Label + control + hint + inline error.
 * @param {{
 *   id: string,
 *   label: string,
 *   hint?: string,
 *   error?: string,
 *   suffix?: string,
 *   className?: string,
 *   children: React.ReactNode,
 * }} props
 */
function FieldShell({ id, label, hint, error, suffix, className, children }) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {suffix ? (
        <div className="relative">
          {children}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-subtle-foreground"
          >
            {suffix}
          </span>
        </div>
      ) : (
        children
      )}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-5 text-subtle-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1 text-xs leading-5 text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

function NumberField({ control, name, id, label, hint = '', emptyMessage, max, maxLabel, disabled }) {
  return (
    <Controller
      control={control}
      name={name}
      rules={wholeNumberRule(emptyMessage, max, maxLabel)}
      render={({ field, fieldState }) => (
        <FieldShell id={id} label={label} hint={hint} error={fieldState.error?.message}>
          <Input
            {...field}
            {...fieldAria(id, hint, fieldState.error?.message)}
            id={id}
            type="number"
            inputMode="numeric"
            min={0}
            max={max}
            step={1}
            autoComplete="off"
            disabled={disabled}
            className="tabular-nums"
          />
        </FieldShell>
      )}
    />
  );
}

function ShareField({ control, name, id, label, hint, emptyMessage = 'Enter a percentage (0–100).', disabled }) {
  return (
    <Controller
      control={control}
      name={name}
      rules={percentRule(emptyMessage)}
      render={({ field, fieldState }) => (
        <FieldShell
          id={id}
          label={label}
          hint={hint}
          error={fieldState.error?.message}
          suffix="%"
        >
          <Input
            {...field}
            {...fieldAria(id, hint, fieldState.error?.message)}
            id={id}
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step={1}
            autoComplete="off"
            disabled={disabled}
            className="pr-8 tabular-nums"
          />
        </FieldShell>
      )}
    />
  );
}

/** @param {import('../../lib/api.js').PricingModel} model */
function modelMeta(model) {
  const tier = TIER_LABELS[model.tier] ?? model.tier;
  const caching = model.supportsCaching ? 'caching documented' : 'caching not documented';
  const batch = model.supportsBatch ? 'batch documented' : 'batch not documented';
  return `${tier} · ${caching} · ${batch}`;
}

/**
 * One workload line: provider/model selectors, four usage numbers, and two
 * documented-lever shares. Validation lives on each controlled field so the
 * page only has to orchestrate submission.
 *
 * @param {{
 *   control: any,
 *   index: number,
 *   fieldId: string,
 *   lineCount: number,
 *   modelsByProvider: Record<string, import('../../lib/api.js').PricingModel[]>,
 *   pricingStatus: 'loading'|'ready'|'error',
 *   disabled: boolean,
 *   onRemove: (index: number) => void,
 *   onProviderChange: (index: number, provider: string) => void,
 * }} props
 */
export default function WorkloadLineCard({
  control,
  index,
  fieldId,
  lineCount,
  modelsByProvider,
  pricingStatus,
  disabled,
  onRemove,
  onProviderChange,
}) {
  const providerName = `lines.${index}.provider`;
  const modelName = `lines.${index}.modelId`;

  const provider = useWatch({ control, name: providerName });
  const modelId = useWatch({ control, name: modelName });

  const catalogueReady = pricingStatus === 'ready';
  const providerModels = modelsByProvider[provider] ?? [];
  const selectedModel = providerModels.find((model) => model.modelId === modelId) ?? null;

  const idFor = (name) => `line-${fieldId}-${name}`;

  /** @param {unknown} value */
  const modelRule = (value) => {
    if (!value) return MODEL_MESSAGE;
    if (!catalogueReady) return true;
    return providerModels.some((model) => model.modelId === value) ? true : MODEL_MESSAGE;
  };

  let modelHint = 'Choose a model to see its documented capabilities.';
  if (!catalogueReady) {
    modelHint = 'Waiting for the price catalogue to load.';
  } else if (providerModels.length === 0) {
    modelHint = 'No models for this provider in the current catalogue. Choose another provider.';
  } else if (selectedModel) {
    modelHint = `Catalogue snapshot ${formatDate(selectedModel.dateChecked)}.`;
  }

  const placeholder = !catalogueReady
    ? 'Loading models…'
    : providerModels.length === 0
      ? 'No models for this provider'
      : 'Select a model';

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Workload line {index + 1}</h2>
          {selectedModel ? (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{modelMeta(selectedModel)}</p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="-mt-1 -mr-1 shrink-0 text-subtle-foreground hover:text-danger"
          aria-label={`Remove workload line ${index + 1}`}
          onClick={() => onRemove(index)}
          disabled={disabled || lineCount <= 1}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Controller
          control={control}
          name={providerName}
          rules={enumRule(PROVIDERS, 'Choose a provider.')}
          render={({ field, fieldState }) => (
            <FieldShell id={idFor('provider')} label="Provider" error={fieldState.error?.message}>
              <NativeSelect
                id={idFor('provider')}
                value={field.value ?? ''}
                onChange={(event) => onProviderChange(index, event.target.value)}
                onBlur={field.onBlur}
                disabled={disabled}
                error={fieldState.error?.message}
              >
                <option value="" disabled>
                  Select provider
                </option>
                {PROVIDERS.map((item) => (
                  <option key={item} value={item}>
                    {PROVIDER_LABELS[item]}
                  </option>
                ))}
              </NativeSelect>
            </FieldShell>
          )}
        />

        <Controller
          control={control}
          name={modelName}
          rules={{ validate: modelRule }}
          render={({ field, fieldState }) => {
            const selectDisabled = disabled || !catalogueReady || providerModels.length === 0;
            const isStale =
              Boolean(field.value) &&
              !providerModels.some((model) => model.modelId === field.value);

            return (
              <FieldShell
                id={idFor('modelId')}
                label="Model"
                hint={modelHint}
                error={fieldState.error?.message}
              >
                <NativeSelect
                  id={idFor('modelId')}
                  value={field.value ?? ''}
                  onChange={(event) => field.onChange(event.target.value)}
                  onBlur={field.onBlur}
                  disabled={selectDisabled}
                  hint={modelHint}
                  error={fieldState.error?.message}
                >
                  <option value="" disabled>
                    {placeholder}
                  </option>
                  {isStale ? (
                    <option value={field.value} disabled>
                      {field.value} (not in current catalogue)
                    </option>
                  ) : null}
                  {providerModels.map((model) => (
                    <option key={model.modelId} value={model.modelId}>
                      {model.displayName}
                    </option>
                  ))}
                </NativeSelect>
              </FieldShell>
            );
          }}
        />

        <NumberField
          control={control}
          name={`lines.${index}.requestsPerMonth`}
          id={idFor('requestsPerMonth')}
          label="Requests per month"
          emptyMessage="Enter monthly requests."
          max={LIMITS.maxRequestsPerMonth}
          maxLabel={REQUESTS_LIMIT_LABEL}
          disabled={disabled}
        />

        <NumberField
          control={control}
          name={`lines.${index}.inputTokensPerRequest`}
          id={idFor('inputTokensPerRequest')}
          label="Input tokens per request"
          emptyMessage="Enter input tokens per request."
          max={LIMITS.maxTokensPerRequest}
          maxLabel={TOKENS_LIMIT_LABEL}
          disabled={disabled}
        />

        <NumberField
          control={control}
          name={`lines.${index}.outputTokensPerRequest`}
          id={idFor('outputTokensPerRequest')}
          label="Output tokens per request"
          emptyMessage="Enter output tokens per request."
          max={LIMITS.maxTokensPerRequest}
          maxLabel={TOKENS_LIMIT_LABEL}
          disabled={disabled}
        />

        <Controller
          control={control}
          name={`lines.${index}.taskType`}
          rules={enumRule(TASK_TYPES, 'Choose a task type.')}
          render={({ field, fieldState }) => (
            <FieldShell id={idFor('taskType')} label="Task type" error={fieldState.error?.message}>
              <NativeSelect
                id={idFor('taskType')}
                value={field.value ?? ''}
                onChange={(event) => field.onChange(event.target.value)}
                onBlur={field.onBlur}
                disabled={disabled}
                error={fieldState.error?.message}
              >
                <option value="" disabled>
                  Select task type
                </option>
                {TASK_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {TASK_TYPE_LABELS[item]}
                  </option>
                ))}
              </NativeSelect>
            </FieldShell>
          )}
        />

        <Controller
          control={control}
          name={`lines.${index}.qualityRequirement`}
          rules={enumRule(QUALITY_REQUIREMENTS, 'Choose a quality requirement.')}
          render={({ field, fieldState }) => (
            <FieldShell
              id={idFor('qualityRequirement')}
              label="Quality requirement"
              hint={QUALITY_HINT}
              error={fieldState.error?.message}
            >
              <NativeSelect
                id={idFor('qualityRequirement')}
                value={field.value ?? ''}
                onChange={(event) => field.onChange(event.target.value)}
                onBlur={field.onBlur}
                disabled={disabled}
                hint={QUALITY_HINT}
                error={fieldState.error?.message}
              >
                <option value="" disabled>
                  Select quality bar
                </option>
                {QUALITY_REQUIREMENTS.map((item) => (
                  <option key={item} value={item}>
                    {QUALITY_REQUIREMENT_LABELS[item]}
                  </option>
                ))}
              </NativeSelect>
            </FieldShell>
          )}
        />

        <ShareField
          control={control}
          name={`lines.${index}.repeatedPrefixShare`}
          id={idFor('repeatedPrefixShare')}
          label="Repeated-prefix share"
          hint="Percent of input tokens that repeat a stable cacheable prefix."
          disabled={disabled}
        />

        <ShareField
          control={control}
          name={`lines.${index}.batchEligibleShare`}
          id={idFor('batchEligibleShare')}
          label="Batch-eligible share"
          hint="Percent of requests that tolerate delayed batch processing."
          disabled={disabled}
        />
      </div>
    </Card>
  );
}
