import {
  PROVIDER_LABELS,
  PROVIDERS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from '@tokenpilot/shared';

import { describedBy, inputClass, selectClass } from '../FormField.jsx';
import InferredBadge from './InferredBadge.jsx';
import NeedsInputBadge from './NeedsInputBadge.jsx';
import ReviewField from './ReviewField.jsx';
import { isInferredField } from '../../lib/intakeDraft.js';

/**
 * One extracted workload as an editable review card. Every field is rendered
 * with the value the extraction returned: nulls are empty, never defaulted.
 * @param {{
 *   line: import('../../lib/intakeDraft.js').ReviewLine,
 *   index: number,
 *   modelsForProvider: import('../../lib/api.js').PricingModel[],
 *   selectedModel: import('../../lib/api.js').PricingModel|undefined,
 *   errors: Record<string, string>,
 *   missing: string[],
 *   catalogueReady: boolean,
 *   onChange: (field: string, value: string) => void
 * }} props
 */
export default function ReviewLineCard({
  line,
  index,
  modelsForProvider,
  selectedModel,
  errors,
  missing,
  catalogueReady,
  onChange,
}) {
  const lineNumber = index + 1;
  const idFor = (field) => `review-${line.id}-${field}`;

  /** @param {string} field */
  function badgesFor(field) {
    const nodes = [];
    if (isInferredField(line, field)) {
      nodes.push(<InferredBadge key="inferred" meta={line.fieldMeta?.[field]} />);
    }
    if (missing.includes(field)) {
      nodes.push(<NeedsInputBadge key="needs-input" />);
    }
    return nodes.length > 0 ? <>{nodes}</> : null;
  }

  /**
   * @param {string} field
   * @param {string} [hintMarker]
   */
  function describedFor(field, hintMarker = 'hint') {
    return describedBy(idFor(field), {
      hint: hintMarker,
      error: errors[field],
    });
  }

  return (
    <fieldset className="rounded-xl border border-white/8 bg-ink-900/60 p-4 sm:p-5">
      <legend className="sr-only">Extracted workload {lineNumber}</legend>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">Extracted workload {lineNumber}</h3>
        <p className="text-xs text-slate-500">
          {missing.length > 0
            ? `${missing.length} field${missing.length === 1 ? '' : 's'} left blank by the extraction`
            : 'All nine fields are present'}
        </p>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ReviewField
          id={idFor('provider')}
          label="Provider"
          hint="Only providers in the price catalogue are supported."
          error={errors.provider}
          badge={badgesFor('provider')}
        >
          <select
            id={idFor('provider')}
            className={selectClass}
            value={line.provider}
            onChange={(event) => onChange('provider', event.target.value)}
            aria-required="true"
            aria-invalid={errors.provider ? 'true' : undefined}
            aria-describedby={describedFor('provider', 'hint')}
          >
            <option value="">Choose a provider…</option>
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_LABELS[provider]}
              </option>
            ))}
          </select>
        </ReviewField>

        <ReviewField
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
          badge={badgesFor('modelId')}
        >
          <select
            id={idFor('modelId')}
            className={selectClass}
            value={line.modelId}
            onChange={(event) => onChange('modelId', event.target.value)}
            aria-required="true"
            aria-invalid={errors.modelId ? 'true' : undefined}
            aria-describedby={describedFor('modelId', 'hint')}
          >
            <option value="">Choose a model…</option>
            {line.modelId && !selectedModel ? (
              <option value={line.modelId} disabled>
                {line.modelId}{' '}
                {catalogueReady ? '(not in the current catalogue)' : '(loading catalogue…)'}
              </option>
            ) : null}
            {modelsForProvider.map((model) => (
              <option key={model.modelId} value={model.modelId}>
                {model.displayName}
              </option>
            ))}
          </select>
        </ReviewField>

        <ReviewField
          id={idFor('requestsPerMonth')}
          label="Requests per month"
          hint="All API calls for this workload in a typical month."
          error={errors.requestsPerMonth}
          badge={badgesFor('requestsPerMonth')}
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
            aria-required="true"
            aria-invalid={errors.requestsPerMonth ? 'true' : undefined}
            aria-describedby={describedFor('requestsPerMonth', 'hint')}
          />
        </ReviewField>

        <ReviewField
          id={idFor('inputTokensPerRequest')}
          label="Input tokens per request"
          hint="Prompt tokens, including system prompt and retrieved context."
          error={errors.inputTokensPerRequest}
          badge={badgesFor('inputTokensPerRequest')}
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
            aria-required="true"
            aria-invalid={errors.inputTokensPerRequest ? 'true' : undefined}
            aria-describedby={describedFor('inputTokensPerRequest', 'hint')}
          />
        </ReviewField>

        <ReviewField
          id={idFor('outputTokensPerRequest')}
          label="Output tokens per request"
          hint="Tokens the model generates, including reasoning tokens if billed."
          error={errors.outputTokensPerRequest}
          badge={badgesFor('outputTokensPerRequest')}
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
            aria-required="true"
            aria-invalid={errors.outputTokensPerRequest ? 'true' : undefined}
            aria-describedby={describedFor('outputTokensPerRequest', 'hint')}
          />
        </ReviewField>

        <ReviewField
          id={idFor('taskType')}
          label="Task type"
          hint="Drives routing eligibility in the estimate."
          error={errors.taskType}
          badge={badgesFor('taskType')}
        >
          <select
            id={idFor('taskType')}
            className={selectClass}
            value={line.taskType}
            onChange={(event) => onChange('taskType', event.target.value)}
            aria-required="true"
            aria-invalid={errors.taskType ? 'true' : undefined}
            aria-describedby={describedFor('taskType', 'hint')}
          >
            <option value="">Choose a task type…</option>
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_TYPE_LABELS[task]}
              </option>
            ))}
          </select>
        </ReviewField>

        <ReviewField
          id={idFor('qualityRequirement')}
          label="Quality requirement"
          hint="How much quality you need. Stricter bars reduce routing eligibility."
          error={errors.qualityRequirement}
          badge={badgesFor('qualityRequirement')}
        >
          <select
            id={idFor('qualityRequirement')}
            className={selectClass}
            value={line.qualityRequirement}
            onChange={(event) => onChange('qualityRequirement', event.target.value)}
            aria-required="true"
            aria-invalid={errors.qualityRequirement ? 'true' : undefined}
            aria-describedby={describedFor('qualityRequirement', 'hint')}
          >
            <option value="">Choose a quality requirement…</option>
            {QUALITY_REQUIREMENTS.map((quality) => (
              <option key={quality} value={quality}>
                {QUALITY_REQUIREMENT_LABELS[quality]}
              </option>
            ))}
          </select>
        </ReviewField>

        <ReviewField
          id={idFor('repeatedPrefixShare')}
          label="Repeated-prefix share"
          hint="Percent of input tokens that repeat a stable prefix (cacheable)."
          error={errors.repeatedPrefixShare}
          badge={badgesFor('repeatedPrefixShare')}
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
              aria-required="true"
              aria-invalid={errors.repeatedPrefixShare ? 'true' : undefined}
              aria-describedby={describedFor('repeatedPrefixShare', 'hint')}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500"
            >
              %
            </span>
          </div>
        </ReviewField>

        <ReviewField
          id={idFor('batchEligibleShare')}
          label="Batch-eligible share"
          hint="Percent of requests that tolerate delayed batch processing."
          error={errors.batchEligibleShare}
          badge={badgesFor('batchEligibleShare')}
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
              aria-required="true"
              aria-invalid={errors.batchEligibleShare ? 'true' : undefined}
              aria-describedby={describedFor('batchEligibleShare', 'hint')}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500"
            >
              %
            </span>
          </div>
        </ReviewField>
      </div>

      {line.assumptions.length > 0 ? (
        <div className="mt-4 border-t border-white/5 pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
            Extraction assumptions
          </h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-400">
            {line.assumptions.map((assumption, assumptionIndex) => (
              <li key={assumptionIndex}>{assumption}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {missing.length > 0 ? (
        <p className="mt-4 border-t border-white/5 pt-3 text-xs leading-5 text-amber-100/80">
          Fields marked “Needs your input” were not stated in your description. Nothing was filled in
          automatically.
        </p>
      ) : null}
    </fieldset>
  );
}
