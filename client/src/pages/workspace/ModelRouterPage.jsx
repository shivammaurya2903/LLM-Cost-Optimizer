import { useState } from 'react';
import { Route, Sparkles } from 'lucide-react';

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
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Request constraints</CardTitle>
            <CardDescription>
              Prices come from the active catalogue; the browser never sends prices.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="router-task" className="text-sm font-medium text-foreground">
                  Task type
                </label>
                <Select
                  value={form.taskType}
                  onValueChange={(value) => updateForm({ taskType: value })}
                >
                  <SelectTrigger id="router-task">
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
              </div>

              <div className="space-y-1.5">
                <label htmlFor="router-quality" className="text-sm font-medium text-foreground">
                  Quality requirement
                </label>
                <Select
                  value={form.qualityRequirement}
                  onValueChange={(value) => updateForm({ qualityRequirement: value })}
                >
                  <SelectTrigger id="router-quality">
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
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="router-requests" className="text-sm font-medium text-foreground">
                    Requests per month
                  </label>
                  <Input
                    id="router-requests"
                    type="number"
                    min="0"
                    step="1"
                    value={form.requestsPerMonth}
                    onChange={(event) => updateForm({ requestsPerMonth: event.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="router-input-tokens" className="text-sm font-medium text-foreground">
                    Input tokens / request
                  </label>
                  <Input
                    id="router-input-tokens"
                    type="number"
                    min="0"
                    step="1"
                    value={form.inputTokensPerRequest}
                    onChange={(event) =>
                      updateForm({ inputTokensPerRequest: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="router-output-tokens" className="text-sm font-medium text-foreground">
                    Output tokens / request
                  </label>
                  <Input
                    id="router-output-tokens"
                    type="number"
                    min="0"
                    step="1"
                    value={form.outputTokensPerRequest}
                    onChange={(event) =>
                      updateForm({ outputTokensPerRequest: event.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="router-budget" className="text-sm font-medium text-foreground">
                    Monthly budget (USD, optional)
                  </label>
                  <Input
                    id="router-budget"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="No cap"
                    value={form.budgetMonthlyUsd}
                    onChange={(event) => updateForm({ budgetMonthlyUsd: event.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="router-provider" className="text-sm font-medium text-foreground">
                    Allowed provider
                  </label>
                  <Select
                    value={form.allowedProvider}
                    onValueChange={(value) => updateForm({ allowedProvider: value })}
                  >
                    <SelectTrigger id="router-provider">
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
                </div>
              </div>

              <fieldset className="space-y-2 rounded-lg border border-border p-3">
                <legend className="px-1 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  Required capabilities
                </legend>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={form.streaming}
                    onChange={(event) => updateForm({ streaming: event.target.checked })}
                    className="h-4 w-4 rounded border-border"
                  />
                  Streaming responses
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={form.tools}
                    onChange={(event) => updateForm({ tools: event.target.checked })}
                    className="h-4 w-4 rounded border-border"
                  />
                  Tool calling
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={form.structuredOutput}
                    onChange={(event) =>
                      updateForm({ structuredOutput: event.target.checked })
                    }
                    className="h-4 w-4 rounded border-border"
                  />
                  Structured output
                </label>
                <div className="space-y-1.5 pt-1">
                  <label
                    htmlFor="router-context"
                    className="text-sm font-medium text-foreground"
                  >
                    Minimum context window (tokens, optional)
                  </label>
                  <Input
                    id="router-context"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="No requirement"
                    value={form.minContextWindow}
                    onChange={(event) => updateForm({ minContextWindow: event.target.value })}
                  />
                </div>
              </fieldset>

              <Button type="submit" disabled={status === 'loading'} className="w-full">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {status === 'loading' ? 'Evaluating catalogue…' : 'Recommend a model'}
              </Button>
              <p className="text-[11px] leading-5 text-subtle-foreground">
                Capabilities are only treated as supported when the catalogue explicitly records
                them. Recommendations estimate list-price cost; they are not guarantees.
              </p>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {status === 'error' ? (
            <Alert variant="destructive">
              <AlertTitle>Could not compute a recommendation</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {status === 'idle' && !result ? (
            <Card className="p-8 text-center">
              <Route className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-foreground">
                Describe the request to see a ranked recommendation
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                Models that fail a hard requirement are excluded before cost is compared, and the
                selected model includes a plain-language explanation.
              </p>
            </Card>
          ) : null}

          {result ? (
            <>
              {selected ? (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="success">Recommended</Badge>
                      <Badge variant="outline">Tier: {TIER_LABELS[selected.tier] ?? selected.tier}</Badge>
                      {selected.isVerified ? <Badge variant="primary">Verified price</Badge> : null}
                    </div>
                    <CardTitle className="mt-1 text-xl">{selected.displayName}</CardTitle>
                    <CardDescription className="font-mono text-xs">
                      {selected.provider}/{selected.modelId}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-border bg-muted/30 p-3">
                        <p className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
                          Estimated monthly list cost
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                          {formatUsd(selected.estimatedMonthlyCost)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/30 p-3">
                        <p className="text-xs uppercase tracking-[0.08em] text-muted-foreground">
                          Price per 1M tokens
                        </p>
                        <p className="mt-1 text-sm tabular-nums text-foreground">
                          Input {formatUsd(selected.inputUsdPer1m)} · Output{' '}
                          {formatUsd(selected.outputUsdPer1m)}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-foreground">Why this model</h3>
                      <ul className="mt-2 space-y-1.5 text-sm leading-6 text-muted-foreground">
                        {(result.explanation ?? []).map((reason, index) => (
                          <li key={index} className="flex gap-2">
                            <span aria-hidden="true" className="text-primary">
                              •
                            </span>
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Alert variant="warning">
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

              {Array.isArray(result.candidates) && result.candidates.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Eligible candidates</CardTitle>
                    <CardDescription>
                      {formatNumber(result.candidates.length)} models satisfy every constraint,
                      ranked by estimated monthly list cost.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-5">#</TableHead>
                          <TableHead>Model</TableHead>
                          <TableHead>Tier</TableHead>
                          <TableHead className="text-right">Input $/1M</TableHead>
                          <TableHead className="text-right">Output $/1M</TableHead>
                          <TableHead className="pr-5 text-right">Est. monthly</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.candidates.map((candidate) => (
                          <TableRow key={`${candidate.provider}:${candidate.modelId}`}>
                            <TableCell className="pl-5 text-muted-foreground">
                              {candidate.rank}
                            </TableCell>
                            <TableCell>
                              <p className="text-sm font-medium text-foreground">
                                {candidate.displayName}
                              </p>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                {candidate.provider}/{candidate.modelId}
                              </p>
                            </TableCell>
                            <TableCell>{TIER_LABELS[candidate.tier] ?? candidate.tier}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatUsd(candidate.inputUsdPer1m)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatUsd(candidate.outputUsdPer1m)}
                            </TableCell>
                            <TableCell className="pr-5 text-right font-medium tabular-nums">
                              {formatUsd(candidate.estimatedMonthlyCost)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ) : null}

              {Array.isArray(result.excluded) && result.excluded.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Excluded models</CardTitle>
                    <CardDescription>
                      {formatNumber(result.excluded.length)} models were not eligible. Reasons are
                      listed for auditability.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <details className="group">
                      <summary className="cursor-pointer text-sm font-medium text-primary">
                        Show exclusion reasons
                      </summary>
                      <ul className="mt-3 space-y-2">
                        {result.excluded.map((entry) => (
                          <li
                            key={`${entry.provider}:${entry.modelId}`}
                            className="rounded-md border border-border p-3 text-sm"
                          >
                            <p className="font-medium text-foreground">
                              {entry.displayName}{' '}
                              <span className="font-mono text-xs text-muted-foreground">
                                {entry.provider}/{entry.modelId}
                              </span>
                            </p>
                            <ul className="mt-1 space-y-1 text-xs leading-5 text-muted-foreground">
                              {(entry.reasons ?? []).map((reason, index) => (
                                <li key={index}>{reason}</li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </CardContent>
                </Card>
              ) : null}

              {Array.isArray(result.assumptions) && result.assumptions.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Assumptions and limits</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-xs leading-5 text-muted-foreground">
                      {result.assumptions.map((assumption, index) => (
                        <li key={index}>{assumption}</li>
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
