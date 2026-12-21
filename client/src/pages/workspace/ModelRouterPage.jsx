import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Layers,
  Loader2,
  RotateCcw,
  Route,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  XCircle,
} from 'lucide-react';

import {
  PROVIDERS,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPES,
  TASK_TYPE_LABELS,
} from '@tokenpilot/shared/enums';

import { PageHeader } from '../../components/common/page-header.jsx';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert.jsx';
import { Badge } from '../../components/ui/badge.jsx';
import { Button } from '../../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.jsx';
import { Input } from '../../components/ui/input.jsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';
import { formatNumber, formatUsd } from '../../lib/format.js';

const ALL_PROVIDERS = 'all';

const TIER_LABELS = {
  flagship: 'Flagship',
  mid: 'Mid-tier',
  small: 'Small',
};

const INITIAL_FORM = {
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  requestsPerMonth: '10000',
  inputTokensPerRequest: '800',
  outputTokensPerRequest: '300',
  budgetMonthlyUsd: '',
  allowedProvider: ALL_PROVIDERS,
  minContextWindow: '',
  streaming: false,
  tools: false,
  structuredOutput: false,
};

const FIELD_INPUT_CLASS =
  'h-10 rounded-lg border-border bg-card px-3 text-sm shadow-none focus-visible:border-primary';
const SELECT_TRIGGER_CLASS =
  'h-10 rounded-lg border-border bg-card px-3 text-sm shadow-none focus-visible:border-primary';

const CAPABILITIES = [
  {
    key: 'streaming',
    label: 'Streaming responses',
    hint: 'Server-sent token streaming',
  },
  {
    key: 'tools',
    label: 'Tool calling',
    hint: 'Function and tool invocations',
  },
  {
    key: 'structuredOutput',
    label: 'Structured output',
    hint: 'Reliable JSON / schema responses',
  },
];

const ROUTER_STEPS = [
  {
    icon: ShieldCheck,
    title: 'Filter',
    description: 'Drop models that miss tier, capability or provider requirements.',
  },
  {
    icon: Scale,
    title: 'Price',
    description: 'Score survivors with dated list prices per 1M tokens.',
  },
  {
    icon: TrendingDown,
    title: 'Rank',
    description: 'Pick the lowest estimated monthly cost and explain why.',
  },
];

/**
 * @param {string} value
 * @returns {number}
 */
function parseNonNegativeInt(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0 || !Number.isInteger(numeric)) {
    return Number.NaN;
  }
  return numeric;
}

/**
 * @param {{
 *   id: string,
 *   label: string,
 *   hint?: string,
 *   className?: string,
 *   children: React.ReactNode,
 * }} props
 */
function FormField({ id, label, hint, className, children }) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** @param {{ children: React.ReactNode }} props */
function SectionLabel({ children }) {
  return (
    <p className="text-[11px] font-semibold tracking-[0.12em] text-subtle-foreground uppercase">
      {children}
    </p>
  );
}

/** @param {{ icon: React.ComponentType<{ className?: string }>, title: string, description: string, index: number }} props */
function StepCard({ icon: Icon, title, description, index }) {
  return (
    <div className="relative rounded-lg border border-border/80 bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="text-[11px] font-semibold tabular-nums text-subtle-foreground">
          0{index + 1}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
    </div>
  );
}

function RouterEmptyState() {
  return (
    <section className="relative overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-24 size-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-20 size-72 rounded-full bg-teal/10 blur-3xl"
      />
      <div className="relative p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">
            <Sparkles className="size-3" aria-hidden="true" />
            Deterministic router
          </Badge>
          <span className="text-xs text-muted-foreground">Eligibility before cost</span>
        </div>

        <h2 className="mt-5 max-w-xl text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Match every request to the cheapest eligible model.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Set your workload profile and hard constraints. The router evaluates every active catalogue
          model, then ranks only the ones that qualify.
        </p>

        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {ROUTER_STEPS.map((step, index) => (
            <StepCard key={step.title} {...step} index={index} />
          ))}
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-lg border border-border/80 bg-muted/40 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
            <Route className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              Describe the request to see a ranked recommendation
            </p>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
              Models that fail a hard requirement are excluded before cost is compared, and the
              selected model includes a plain-language explanation.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function RouterLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Evaluating catalogue">
      <Card className="overflow-hidden">
        <div className="h-1 w-full animate-pulse bg-primary-muted" />
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            Evaluating constraints against the active catalogue…
          </div>
          <div className="mt-5 h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="mt-2 h-4 w-36 animate-pulse rounded bg-muted/70" />
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-20 animate-pulse rounded-lg bg-muted/60" />
            ))}
          </div>
        </div>
      </Card>
      <Card className="p-5">
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-4 space-y-3">
          <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-muted/60" />
        </div>
      </Card>
    </div>
  );
}

export default function ModelRouterPage() {
  useDocumentTitle('Model router');
  const [form, setForm] = useState(INITIAL_FORM);
  const [status, setStatus] = useState(/** @type {'idle'|'loading'|'ready'|'error'} */ ('idle'));
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [result, setResult] = useState(/** @type {Record<string, any>|null} */ (null));

  /** @param {Partial<typeof INITIAL_FORM>} patch */
  function updateForm(patch) {
    setForm((prev) => ({ ...prev, ...patch }));
  }

  function handleReset() {
    setForm(INITIAL_FORM);
    setResult(null);
    setError(null);
    setStatus('idle');
  }

  /** @param {React.FormEvent<HTMLFormElement>} event */
  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const requestsPerMonth = parseNonNegativeInt(form.requestsPerMonth);
    const inputTokensPerRequest = parseNonNegativeInt(form.inputTokensPerRequest);
    const outputTokensPerRequest = parseNonNegativeInt(form.outputTokensPerRequest);
    if (
      !Number.isFinite(requestsPerMonth) ||
      !Number.isFinite(inputTokensPerRequest) ||
      !Number.isFinite(outputTokensPerRequest)
    ) {
      setStatus('error');
      setResult(null);
      setError('Requests and token counts must be whole numbers of zero or more.');
      return;
    }

    /** @type {Record<string, any>} */
    const payload = {
      taskType: form.taskType,
      qualityRequirement: form.qualityRequirement,
      requestsPerMonth,
      inputTokensPerRequest,
      outputTokensPerRequest,
    };

    if (form.budgetMonthlyUsd.trim() !== '') {
      const budget = Number(form.budgetMonthlyUsd);
      if (!Number.isFinite(budget) || budget < 0) {
        setStatus('error');
        setResult(null);
        setError('Monthly budget must be a non-negative number.');
        return;
      }
      payload.budgetMonthlyUsd = budget;
    }
    if (form.allowedProvider !== ALL_PROVIDERS) {
      payload.allowedProviders = [form.allowedProvider];
    }

    /** @type {Record<string, any>} */
    const capabilities = {};
    if (form.streaming) capabilities.streaming = true;
    if (form.tools) capabilities.tools = true;
    if (form.structuredOutput) capabilities.structuredOutput = true;
    if (form.minContextWindow.trim() !== '') {
      const window = parseNonNegativeInt(form.minContextWindow);
      if (!Number.isFinite(window) || window < 1) {
        setStatus('error');
        setResult(null);
        setError('Minimum context window must be a positive whole number of tokens.');
        return;
      }
      capabilities.minContextWindow = window;
    }
    if (Object.keys(capabilities).length > 0) {
      payload.requiredCapabilities = capabilities;
    }

    setStatus('loading');
    setResult(null);
    try {
      const data = await api.recommendRoute(payload);
      setResult(data.recommendation ?? null);
      setStatus('ready');
    } catch (requestError) {
      setStatus('error');
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not compute a routing recommendation.',
      );
    }
  }

  const selected = result?.selected ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Routing"
        title="Model router"
        description="Find the cheapest catalogue model that satisfies your quality, capability and budget constraints. Eligibility is checked before cost, and every decision explains why."
        actions={
          result || status === 'error' ? (
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </Button>
          ) : null
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
        <Card className="overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_40px_-28px_rgba(15,23,42,0.28)] xl:sticky xl:top-20">
          <div className="border-b border-border/70 bg-gradient-to-br from-primary-soft/80 via-card to-card px-5 py-5">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-card text-primary shadow-xs">
                <Route className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-[15px]">Request constraints</CardTitle>
                <CardDescription className="mt-1 text-xs leading-5">
                  Prices come from the active catalogue; the browser never sends prices.
                </CardDescription>
              </div>
            </div>
          </div>

          <CardContent className="p-5">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <section className="space-y-4" aria-label="Workload profile">
                <SectionLabel>Workload profile</SectionLabel>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <FormField id="router-task" label="Task type">
                    <Select
                      value={form.taskType}
                      onValueChange={(value) => updateForm({ taskType: value })}
                    >
                      <SelectTrigger id="router-task" className={SELECT_TRIGGER_CLASS}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TASK_TYPES.map((task) => (
                          <SelectItem key={task} value={task}>
                            {TASK_TYPE_LABELS[task] ?? task}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>

                  <FormField id="router-quality" label="Quality requirement">
                    <Select
                      value={form.qualityRequirement}
                      onValueChange={(value) => updateForm({ qualityRequirement: value })}
                    >
                      <SelectTrigger id="router-quality" className={SELECT_TRIGGER_CLASS}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {QUALITY_REQUIREMENTS.map((quality) => (
                          <SelectItem key={quality} value={quality}>
                            {QUALITY_REQUIREMENT_LABELS[quality] ?? quality}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>

                <FormField id="router-requests" label="Requests per month">
                  <Input
                    id="router-requests"
                    type="number"
                    min="0"
                    step="1"
                    value={form.requestsPerMonth}
                    onChange={(event) => updateForm({ requestsPerMonth: event.target.value })}
                    className={FIELD_INPUT_CLASS}
                  />
                </FormField>

                <div className="grid grid-cols-2 gap-3">
                  <FormField id="router-input-tokens" label="Input tokens / req">
                    <Input
                      id="router-input-tokens"
                      type="number"
                      min="0"
                      step="1"
                      value={form.inputTokensPerRequest}
                      onChange={(event) =>
                        updateForm({ inputTokensPerRequest: event.target.value })
                      }
                      className={FIELD_INPUT_CLASS}
                    />
                  </FormField>
                  <FormField id="router-output-tokens" label="Output tokens / req">
                    <Input
                      id="router-output-tokens"
                      type="number"
                      min="0"
                      step="1"
                      value={form.outputTokensPerRequest}
                      onChange={(event) =>
                        updateForm({ outputTokensPerRequest: event.target.value })
                      }
                      className={FIELD_INPUT_CLASS}
                    />
                  </FormField>
                </div>
              </section>

              <section className="space-y-4 border-t border-border/70 pt-5" aria-label="Budget and provider">
                <div className="flex items-center gap-2">
                  <Scale className="size-3.5 text-subtle-foreground" aria-hidden="true" />
                  <SectionLabel>Budget &amp; provider</SectionLabel>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FormField id="router-budget" label="Monthly budget (USD)">
                    <Input
                      id="router-budget"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="No cap"
                      value={form.budgetMonthlyUsd}
                      onChange={(event) => updateForm({ budgetMonthlyUsd: event.target.value })}
                      className={FIELD_INPUT_CLASS}
                    />
                  </FormField>
                  <FormField id="router-provider" label="Allowed provider">
                    <Select
                      value={form.allowedProvider}
                      onValueChange={(value) => updateForm({ allowedProvider: value })}
                    >
                      <SelectTrigger id="router-provider" className={SELECT_TRIGGER_CLASS}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_PROVIDERS}>Any provider</SelectItem>
                        {PROVIDERS.map((provider) => (
                          <SelectItem key={provider} value={provider}>
                            {PROVIDER_LABELS[provider] ?? provider}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>
              </section>

              <fieldset className="space-y-3 border-t border-border/70 pt-5">
                <legend className="sr-only">Required capabilities</legend>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-3.5 text-subtle-foreground" aria-hidden="true" />
                  <SectionLabel>Required capabilities</SectionLabel>
                </div>

                <div className="space-y-2">
                  {CAPABILITIES.map((capability) => {
                    const checked = Boolean(form[capability.key]);
                    return (
                      <label
                        key={capability.key}
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-all',
                          checked
                            ? 'border-primary/45 bg-primary-soft/70 shadow-[0_0_0_1px_rgba(37,99,235,0.08)]'
                            : 'border-border bg-card hover:border-border-strong hover:bg-muted/30',
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            updateForm({ [capability.key]: event.target.checked })
                          }
                          className="mt-0.5 size-4 shrink-0 rounded border-border accent-[var(--color-primary)]"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-foreground">
                            {capability.label}
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                            {capability.hint}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                <FormField
                  id="router-context"
                  label="Minimum context window (tokens)"
                  hint="Optional — leave blank when any context size is acceptable."
                >
                  <Input
                    id="router-context"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="No requirement"
                    value={form.minContextWindow}
                    onChange={(event) => updateForm({ minContextWindow: event.target.value })}
                    className={FIELD_INPUT_CLASS}
                  />
                </FormField>
              </fieldset>

              <div className="space-y-3 border-t border-border/70 pt-5">
                <Button
                  type="submit"
                  disabled={status === 'loading'}
                  className="h-11 w-full rounded-lg bg-primary text-sm font-medium shadow-sm hover:bg-primary-hover"
                >
                  {status === 'loading' ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="size-4" aria-hidden="true" />
                  )}
                  {status === 'loading' ? 'Evaluating catalogue…' : 'Recommend a model'}
                </Button>
                <p className="flex items-start gap-2 text-[11px] leading-5 text-subtle-foreground">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Capabilities are only treated as supported when the catalogue explicitly records
                    them. Recommendations estimate list-price cost; they are not guarantees.
                  </span>
                </p>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          {status === 'error' ? (
            <Alert
              variant="destructive"
              className="rounded-xl border-danger-border bg-danger-soft/70 px-4 py-3.5"
            >
              <AlertTitle>Could not compute a recommendation</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {status === 'loading' ? <RouterLoading /> : null}

          {status === 'idle' && !result ? <RouterEmptyState /> : null}

          {result ? (
            <>
              {selected ? (
                <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                  <div
                    aria-hidden="true"
                    className="h-1 w-full bg-gradient-to-r from-primary via-teal to-success"
                  />
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="success">Recommended</Badge>
                          <Badge variant="outline">
                            Tier: {TIER_LABELS[selected.tier] ?? selected.tier}
                          </Badge>
                          {selected.isVerified ? (
                            <Badge variant="primary">Verified price</Badge>
                          ) : null}
                        </div>
                        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
                          {selected.displayName}
                        </h2>
                        <p className="mt-1.5 inline-flex max-w-full items-center rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
                          <span className="truncate">
                            {selected.provider}/{selected.modelId}
                          </span>
                        </p>
                      </div>

                      <div className="shrink-0 sm:text-right">
                        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-subtle-foreground">
                          Estimated monthly list cost
                        </p>
                        <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                          {formatUsd(selected.estimatedMonthlyCost)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Before caching, batch &amp; committed discounts
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-border/80 bg-muted/25 p-3.5">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle-foreground">
                          Input
                        </p>
                        <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                          {formatUsd(selected.inputUsdPer1m)}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            / 1M tokens
                          </span>
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/80 bg-muted/25 p-3.5">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle-foreground">
                          Output
                        </p>
                        <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                          {formatUsd(selected.outputUsdPer1m)}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            / 1M tokens
                          </span>
                        </p>
                      </div>
                      <div className="rounded-lg border border-border/80 bg-muted/25 p-3.5">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle-foreground">
                          Eligible pool
                        </p>
                        <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                          {formatNumber(
                            Array.isArray(result.candidates) ? result.candidates.length : 1,
                          )}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            candidate
                            {(Array.isArray(result.candidates) ? result.candidates.length : 1) === 1
                              ? ''
                              : 's'}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              ) : (
                <Alert variant="warning" className="rounded-xl px-4 py-3.5">
                  <AlertTitle>No eligible model</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 space-y-1">
                      {(result.explanation ?? []).map((reason, index) => (
                        <li key={index}>{reason}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {selected ? (
                <Card className="overflow-hidden">
                  <CardHeader className="flex-row items-center gap-3 space-y-0 border-b border-border/70 bg-muted/20 px-5 py-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <CardTitle>Why this model</CardTitle>
                      <CardDescription className="mt-0.5 text-xs">
                        A trace of the eligibility, pricing and ranking decisions.
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="p-5">
                    <ol className="space-y-3">
                      {(result.explanation ?? []).map((reason, index) => (
                        <li key={index} className="flex gap-3 text-sm leading-6 text-muted-foreground">
                          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold tabular-nums text-primary">
                            {index + 1}
                          </span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
              ) : null}

              {Array.isArray(result.candidates) && result.candidates.length > 0 ? (
                <Card className="overflow-hidden">
                  <CardHeader className="flex-row items-center gap-3 space-y-0 border-b border-border/70 bg-muted/20 px-5 py-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Layers className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <CardTitle>Eligible candidates</CardTitle>
                      <CardDescription className="mt-0.5 text-xs">
                        {formatNumber(result.candidates.length)} models satisfy every constraint,
                        ranked by estimated monthly list cost.
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="hidden sm:inline-flex">
                      {formatNumber(result.candidates.length)} eligible
                    </Badge>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableHead className="pl-5">#</TableHead>
                            <TableHead>Model</TableHead>
                            <TableHead>Tier</TableHead>
                            <TableHead className="text-right">Input $/1M</TableHead>
                            <TableHead className="text-right">Output $/1M</TableHead>
                            <TableHead className="pr-5 text-right">Est. monthly</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.candidates.map((candidate) => {
                            const isSelected =
                              selected &&
                              candidate.provider === selected.provider &&
                              candidate.modelId === selected.modelId;
                            return (
                              <TableRow
                                key={`${candidate.provider}:${candidate.modelId}`}
                                className={cn(
                                  isSelected && 'bg-primary-soft/45 hover:bg-primary-soft/55',
                                )}
                              >
                                <TableCell className="pl-5">
                                  <span
                                    className={cn(
                                      'flex size-6 items-center justify-center rounded-md text-xs font-semibold tabular-nums',
                                      isSelected
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted text-muted-foreground',
                                    )}
                                  >
                                    {candidate.rank}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-medium text-foreground">
                                      {candidate.displayName}
                                    </p>
                                    {isSelected ? (
                                      <Badge variant="primary">Selected</Badge>
                                    ) : null}
                                  </div>
                                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                    {candidate.provider}/{candidate.modelId}
                                  </p>
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      candidate.tier === 'flagship'
                                        ? 'primary'
                                        : candidate.tier === 'small'
                                          ? 'success'
                                          : 'default'
                                    }
                                  >
                                    {TIER_LABELS[candidate.tier] ?? candidate.tier}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right tabular-nums text-muted-foreground">
                                  {formatUsd(candidate.inputUsdPer1m)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums text-muted-foreground">
                                  {formatUsd(candidate.outputUsdPer1m)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'pr-5 text-right font-semibold tabular-nums',
                                    isSelected ? 'text-primary' : 'text-foreground',
                                  )}
                                >
                                  {formatUsd(candidate.estimatedMonthlyCost)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              {Array.isArray(result.excluded) && result.excluded.length > 0 ? (
                <Card className="overflow-hidden">
                  <CardContent className="p-0">
                    <details className="group">
                      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/20 [&::-webkit-details-marker]:hidden">
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <XCircle className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold tracking-tight text-foreground">
                              Excluded models
                            </span>
                            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                              {formatNumber(result.excluded.length)} models were not eligible.
                              Reasons are listed for auditability.
                            </span>
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-primary">
                          Show exclusion reasons
                          <ChevronDown
                            className="size-3.5 transition-transform group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </span>
                      </summary>
                      <div className="border-t border-border/70 p-5 pt-4">
                        <ul className="space-y-2">
                          {result.excluded.map((entry) => (
                            <li
                              key={`${entry.provider}:${entry.modelId}`}
                              className="rounded-lg border border-border/80 bg-muted/20 p-3.5"
                            >
                              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
                                {entry.displayName}
                                <span className="font-mono text-xs font-normal text-muted-foreground">
                                  {entry.provider}/{entry.modelId}
                                </span>
                              </p>
                              <ul className="mt-2 space-y-1.5">
                                {(entry.reasons ?? []).map((reason, index) => (
                                  <li
                                    key={index}
                                    className="flex gap-2 text-xs leading-5 text-muted-foreground"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="mt-1.5 size-1 shrink-0 rounded-full bg-subtle-foreground"
                                    />
                                    <span>{reason}</span>
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  </CardContent>
                </Card>
              ) : null}

              {Array.isArray(result.assumptions) && result.assumptions.length > 0 ? (
                <Card className="overflow-hidden">
                  <CardHeader className="flex-row items-center gap-3 space-y-0 border-b border-border/70 bg-muted/20 px-5 py-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <ShieldCheck className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle>Assumptions and limits</CardTitle>
                      <CardDescription className="mt-0.5 text-xs">
                        What this recommendation does and does not account for.
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="p-5">
                    <ul className="grid gap-2.5 sm:grid-cols-2">
                      {result.assumptions.map((assumption, index) => (
                        <li
                          key={index}
                          className="flex gap-2.5 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs leading-5 text-muted-foreground"
                        >
                          <ArrowRight
                            className="mt-0.5 size-3.5 shrink-0 text-subtle-foreground"
                            aria-hidden="true"
                          />
                          <span>{assumption}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
