import {
  PROVIDER_LABELS,
  PROVIDERS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from '@tokenpilot/shared';

import FormField, { describedBy, inputClass, selectClass } from './FormField.jsx';
import { formatTokenCount } from '../lib/format.js';

/**
 * @param {{
 *   line: import('../lib/workloadDraft.js').WorkloadLine,
 *   index: number,
 *   modelsForProvider: import('../lib/api.js').PricingModel[],
 *   selectedModel: import('../lib/api.js').PricingModel|undefined,
 *   errors: Record<string, string>,
 *   canRemove: boolean,
 *   onChange: (field: string, value: string) => void,
 *   onRemove: () => void
 * }} props
 */
export default function WorkloadLineCard({
  line,
  index,
  modelsForProvider,
  selectedModel,
  errors,
  canRemove,
  onChange,
  onRemove,
}) {
  const lineNumber = index + 1;
  const idFor = (field) => `line-${line.id}-${field}`;

  const requests = Number(line.requestsPerMonth);
  const inputTokens = Number(line.inputTokensPerRequest);
  const outputTokens = Number(line.outputTokensPerRequest);
  const monthlyInputTokens =
    Number.isFinite(requests) && Number.isFinite(inputTokens) && requests > 0 && inputTokens > 0
      ? requests * inputTokens
      : 0;
  const monthlyOutputTokens =
    Number.isFinite(requests) && Number.isFinite(outputTokens) && requests > 0 && outputTokens > 0
      ? requests * outputTokens
      : 0;

  return (
    <fieldset className="rounded-xl border border-white/8 bg-ink-900/60 p-4 sm:p-5">
      <legend className="sr-only">Workload line {lineNumber}</legend>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">Workload line {lineNumber}</h3>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-200"
            aria-label={`Remove workload line ${lineNumber}`}
          >
            Remove line
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <FormField id={idFor('provider')} label="Provider" error={errors.provider}>
          <select
            id={idFor('provider')}
            className={selectClass}
            value={line.provider}
            onChange={(event) => onChange('provider', event.target.value)}
            aria-invalid={errors.provider ? 'true' : undefined}
            aria-describedby={describedBy(idFor('provider'), { error: errors.provider })}
          >
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_LABELS[provider]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id={idFor('modelId')}
          label="Model"
          hint={
            selectedModel
              ? `${selectedModel.tier} tier · cached input ${
                  selectedModel.supportsCaching ? 'documented' : 'not documented'
                } · batch ${selectedModel.supportsBatch ? 'documented' : 'not documented'}`
              : 'Model list comes from the official price catalogue.'
          }
          error={errors.modelId}
        >
          <select
            id={idFor('modelId')}
            className={selectClass}
            value={line.modelId}
            onChange={(event) => onChange('modelId', event.target.value)}
            aria-invalid={errors.modelId ? 'true' : undefined}
            aria-describedby={describedBy(idFor('modelId'), {
              hint: selectedModel ? 'model-meta' : undefined,
              error: errors.modelId,
            })}
          >
            <option value="">Select a model…</option>
            {modelsForProvider.map((model) => (
              <option key={model.modelId} value={model.modelId}>
                {model.displayName}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id={idFor('requestsPerMonth')}
          label="Requests per month"
          hint="All API calls for this workload in a typical month."
          error={errors.requestsPerMonth}
        >
          <input
            id={idFor('requestsPerMonth')}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="e.g. 120000"
            className={inputClass}
            value={line.requestsPerMonth}
            onChange={(event) => onChange('requestsPerMonth', event.target.value)}
            aria-invalid={errors.requestsPerMonth ? 'true' : undefined}
            aria-describedby={describedBy(idFor('requestsPerMonth'), {
              hint: 'hint',
              error: errors.requestsPerMonth,
            })}
          />
        </FormField>

        <FormField
          id={idFor('inputTokensPerRequest')}
          label="Input tokens per request"
          hint="Prompt tokens, including system prompt and retrieved context."
          error={errors.inputTokensPerRequest}
        >
          <input
            id={idFor('inputTokensPerRequest')}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="e.g. 1800"
            className={inputClass}
            value={line.inputTokensPerRequest}
            onChange={(event) => onChange('inputTokensPerRequest', event.target.value)}
            aria-invalid={errors.inputTokensPerRequest ? 'true' : undefined}
            aria-describedby={describedBy(idFor('inputTokensPerRequest'), {
              hint: 'hint',
              error: errors.inputTokensPerRequest,
            })}
          />
        </FormField>

        <FormField
          id={idFor('outputTokensPerRequest')}
          label="Output tokens per request"
          hint="Tokens the model generates, including reasoning tokens if billed."
          error={errors.outputTokensPerRequest}
        >
          <input
            id={idFor('outputTokensPerRequest')}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="e.g. 450"
            className={inputClass}
            value={line.outputTokensPerRequest}
            onChange={(event) => onChange('outputTokensPerRequest', event.target.value)}
            aria-invalid={errors.outputTokensPerRequest ? 'true' : undefined}
            aria-describedby={describedBy(idFor('outputTokensPerRequest'), {
              hint: 'hint',
              error: errors.outputTokensPerRequest,
            })}
          />
        </FormField>

        <FormField
          id={idFor('taskType')}
          label="Task type"
          hint="Drives routing eligibility in the estimate."
          error={errors.taskType}
        >
          <select
            id={idFor('taskType')}
            className={selectClass}
            value={line.taskType}
            onChange={(event) => onChange('taskType', event.target.value)}
            aria-invalid={errors.taskType ? 'true' : undefined}
            aria-describedby={describedBy(idFor('taskType'), {
              hint: 'hint',
              error: errors.taskType,
            })}
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_TYPE_LABELS[task]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id={idFor('qualityRequirement')}
          label="Quality requirement"
          hint="How much quality you need. Stricter bars reduce routing eligibility."
          error={errors.qualityRequirement}
        >
          <select
            id={idFor('qualityRequirement')}
            className={selectClass}
            value={line.qualityRequirement}
            onChange={(event) => onChange('qualityRequirement', event.target.value)}
            aria-invalid={errors.qualityRequirement ? 'true' : undefined}
            aria-describedby={describedBy(idFor('qualityRequirement'), {
              hint: 'hint',
              error: errors.qualityRequirement,
            })}
          >
            {QUALITY_REQUIREMENTS.map((quality) => (
              <option key={quality} value={quality}>
                {QUALITY_REQUIREMENT_LABELS[quality]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id={idFor('repeatedPrefixShare')}
          label="Repeated-prefix share"
          hint="Percent of input tokens that repeat a stable prefix (cacheable)."
          error={errors.repeatedPrefixShare}
        >
          <div className="relative">
            <input
              id={idFor('repeatedPrefixShare')}
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="1"
              placeholder="0"
              className={`${inputClass} pr-9`}
              value={line.repeatedPrefixShare}
              onChange={(event) => onChange('repeatedPrefixShare', event.target.value)}
              aria-invalid={errors.repeatedPrefixShare ? 'true' : undefined}
              aria-describedby={describedBy(idFor('repeatedPrefixShare'), {
                hint: 'hint',
                error: errors.repeatedPrefixShare,
              })}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500"
            >
              %
            </span>
          </div>
        </FormField>

        <FormField
          id={idFor('batchEligibleShare')}
          label="Batch-eligible share"
          hint="Percent of requests that tolerate delayed batch processing."
          error={errors.batchEligibleShare}
        >
          <div className="relative">
            <input
              id={idFor('batchEligibleShare')}
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="1"
              placeholder="0"
              className={`${inputClass} pr-9`}
              value={line.batchEligibleShare}
              onChange={(event) => onChange('batchEligibleShare', event.target.value)}
              aria-invalid={errors.batchEligibleShare ? 'true' : undefined}
              aria-describedby={describedBy(idFor('batchEligibleShare'), {
                hint: 'hint',
                error: errors.batchEligibleShare,
              })}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500"
            >
              %
            </span>
          </div>
        </FormField>
      </div>

      <p className="mt-4 border-t border-white/5 pt-3 font-mono text-xs text-slate-500">
        Monthly volume: {formatTokenCount(monthlyInputTokens)} input ·{' '}
        {formatTokenCount(monthlyOutputTokens)} output tokens
      </p>
    </fieldset>
  );
}
