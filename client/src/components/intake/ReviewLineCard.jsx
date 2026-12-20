import {
  PROVIDER_LABELS,
  PROVIDERS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from '@tokenpilot/shared/enums';

import { Input } from '../ui/input.jsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select.jsx';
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

  /** @param {string} field */
  function describedFor(field) {
    const id = idFor(field);
    return errors[field] ? `${id}-hint ${id}-error` : `${id}-hint`;
  }

  const modelHint = selectedModel
    ? `${selectedModel.tier} tier · cached input ${
        selectedModel.supportsCaching ? 'documented' : 'not documented'
      } · batch ${selectedModel.supportsBatch ? 'documented' : 'not documented'}`
    : line.modelId
      ? `Stored value “${line.modelId}” ${
          catalogueReady
            ? 'is not in the current catalogue'
            : 'is being checked against the catalogue'
        }. Choose a model to replace it.`
      : 'Model list comes from the official price catalogue.';

  return (
    <fieldset className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-card sm:p-5">
      <legend className="sr-only">Extracted workload {lineNumber}</legend>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">
          Extracted workload {lineNumber}
        </h2>
        <p className="text-xs text-muted-foreground">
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
          <Select
            value={line.provider}
            onValueChange={(value) => onChange('provider', value)}
          >
            <SelectTrigger
              id={idFor('provider')}
              className="w-full"
              aria-required="true"
              aria-invalid={errors.provider ? 'true' : undefined}
              aria-describedby={describedFor('provider')}
            >
              <SelectValue placeholder="Choose a provider…" />
            </SelectTrigger>
            <SelectContent>
              {PROVIDERS.map((provider) => (
                <SelectItem key={provider} value={provider}>
                  {PROVIDER_LABELS[provider]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ReviewField>

        <ReviewField
          id={idFor('modelId')}
          label="Model"
          hint={modelHint}
          error={errors.modelId}
          badge={badgesFor('modelId')}
        >
          <Select
            value={line.modelId}
            onValueChange={(value) => onChange('modelId', value)}
          >
            <SelectTrigger
              id={idFor('modelId')}
              className="w-full"
              aria-required="true"
              aria-invalid={errors.modelId ? 'true' : undefined}
              aria-describedby={describedFor('modelId')}
            >
              <SelectValue placeholder="Choose a model…" />
            </SelectTrigger>
            <SelectContent>
              {line.modelId && !selectedModel ? (
                <SelectItem value={line.modelId} disabled>
                  {line.modelId}{' '}
                  {catalogueReady
                    ? '(not in the current catalogue)'
                    : '(loading catalogue…)'}
                </SelectItem>
              ) : null}
              {modelsForProvider.map((model) => (
                <SelectItem key={model.modelId} value={model.modelId}>
                  {model.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ReviewField>

        <ReviewField
          id={idFor('requestsPerMonth')}
          label="Requests per month"
          hint="All API calls for this workload in a typical month."
          error={errors.requestsPerMonth}
          badge={badgesFor('requestsPerMonth')}
        >
          <Input
            id={idFor('requestsPerMonth')}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="e.g. 120000"
            className="w-full"
            value={line.requestsPerMonth}
            onChange={(event) => onChange('requestsPerMonth', event.target.value)}
            aria-required="true"
            aria-invalid={errors.requestsPerMonth ? 'true' : undefined}
            aria-describedby={describedFor('requestsPerMonth')}
          />
        </ReviewField>

        <ReviewField
          id={idFor('inputTokensPerRequest')}
          label="Input tokens per request"
          hint="Prompt tokens, including system prompt and retrieved context."
          error={errors.inputTokensPerRequest}
          badge={badgesFor('inputTokensPerRequest')}
        >
          <Input
            id={idFor('inputTokensPerRequest')}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="e.g. 1800"
            className="w-full"
            value={line.inputTokensPerRequest}
            onChange={(event) => onChange('inputTokensPerRequest', event.target.value)}
            aria-required="true"
            aria-invalid={errors.inputTokensPerRequest ? 'true' : undefined}
            aria-describedby={describedFor('inputTokensPerRequest')}
          />
        </ReviewField>

        <ReviewField
          id={idFor('outputTokensPerRequest')}
          label="Output tokens per request"
          hint="Tokens the model generates, including reasoning tokens if billed."
          error={errors.outputTokensPerRequest}
          badge={badgesFor('outputTokensPerRequest')}
        >
          <Input
            id={idFor('outputTokensPerRequest')}
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="e.g. 450"
            className="w-full"
            value={line.outputTokensPerRequest}
            onChange={(event) => onChange('outputTokensPerRequest', event.target.value)}
            aria-required="true"
            aria-invalid={errors.outputTokensPerRequest ? 'true' : undefined}
            aria-describedby={describedFor('outputTokensPerRequest')}
          />
        </ReviewField>

        <ReviewField
          id={idFor('taskType')}
          label="Task type"
          hint="Drives routing eligibility in the estimate."
          error={errors.taskType}
          badge={badgesFor('taskType')}
        >
          <Select
            value={line.taskType}
            onValueChange={(value) => onChange('taskType', value)}
          >
            <SelectTrigger
              id={idFor('taskType')}
              className="w-full"
              aria-required="true"
              aria-invalid={errors.taskType ? 'true' : undefined}
              aria-describedby={describedFor('taskType')}
            >
              <SelectValue placeholder="Choose a task type…" />
            </SelectTrigger>
            <SelectContent>
              {TASK_TYPES.map((task) => (
                <SelectItem key={task} value={task}>
                  {TASK_TYPE_LABELS[task]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ReviewField>

        <ReviewField
          id={idFor('qualityRequirement')}
          label="Quality requirement"
          hint="How much quality you need. Stricter bars reduce routing eligibility."
          error={errors.qualityRequirement}
          badge={badgesFor('qualityRequirement')}
        >
          <Select
            value={line.qualityRequirement}
            onValueChange={(value) => onChange('qualityRequirement', value)}
          >
            <SelectTrigger
              id={idFor('qualityRequirement')}
              className="w-full"
              aria-required="true"
              aria-invalid={errors.qualityRequirement ? 'true' : undefined}
              aria-describedby={describedFor('qualityRequirement')}
            >
              <SelectValue placeholder="Choose a quality requirement…" />
            </SelectTrigger>
            <SelectContent>
              {QUALITY_REQUIREMENTS.map((quality) => (
                <SelectItem key={quality} value={quality}>
                  {QUALITY_REQUIREMENT_LABELS[quality]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ReviewField>

        <ReviewField
          id={idFor('repeatedPrefixShare')}
          label="Repeated-prefix share"
          hint="Percent of input tokens that repeat a stable prefix (cacheable)."
          error={errors.repeatedPrefixShare}
          badge={badgesFor('repeatedPrefixShare')}
        >
          <div className="relative">
            <Input
              id={idFor('repeatedPrefixShare')}
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="0.1"
              placeholder="e.g. 40"
              className="w-full pr-8"
              value={line.repeatedPrefixShare}
              onChange={(event) => onChange('repeatedPrefixShare', event.target.value)}
              aria-required="true"
              aria-invalid={errors.repeatedPrefixShare ? 'true' : undefined}
              aria-describedby={describedFor('repeatedPrefixShare')}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-subtle-foreground"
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
            <Input
              id={idFor('batchEligibleShare')}
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="0.1"
              placeholder="e.g. 20"
              className="w-full pr-8"
              value={line.batchEligibleShare}
              onChange={(event) => onChange('batchEligibleShare', event.target.value)}
              aria-required="true"
              aria-invalid={errors.batchEligibleShare ? 'true' : undefined}
              aria-describedby={describedFor('batchEligibleShare')}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-subtle-foreground"
            >
              %
            </span>
          </div>
        </ReviewField>
      </div>

      {line.assumptions.length > 0 ? (
        <div className="mt-4 border-t border-border pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Extraction assumptions
          </h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-muted-foreground">
            {line.assumptions.map((assumption, assumptionIndex) => (
              <li key={assumptionIndex}>{assumption}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {missing.length > 0 ? (
        <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
          Fields marked “Needs your input” were not stated in your description. Nothing was filled in
          automatically.
        </p>
      ) : null}
    </fieldset>
  );
}
