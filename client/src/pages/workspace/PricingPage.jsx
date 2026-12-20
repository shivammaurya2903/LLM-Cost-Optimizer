import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, History, RefreshCw, Search, Tags } from 'lucide-react';

import { PROVIDER_LABELS, PROVIDERS, MODEL_TIERS } from '@tokenpilot/shared/enums';

import { EmptyState } from '../../components/common/empty-state.jsx';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog.jsx';
import { Input } from '../../components/ui/input.jsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select.jsx';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { usePricing } from '../../hooks/usePricing.js';
import { api } from '../../lib/api.js';
import { formatDate, formatNumber } from '../../lib/format.js';

const ALL = 'all';

const TIER_LABELS = {
  flagship: 'Flagship',
  mid: 'Mid-tier',
  small: 'Small',
};

const CHANGE_FIELD_LABELS = {
  inputUsdPer1m: 'Input $/1M',
  outputUsdPer1m: 'Output $/1M',
  cachedInputUsdPer1m: 'Cached input $/1M',
  batchDiscountPercent: 'Batch discount',
  supportsCaching: 'Caching supported',
  supportsBatch: 'Batch supported',
  isVerified: 'Verified',
};

const PRICE_FIELDS = new Set(['inputUsdPer1m', 'outputUsdPer1m', 'cachedInputUsdPer1m']);

/**
 * @param {string} field
 * @param {unknown} value
 * @returns {string}
 */
function formatChangeValue(field, value) {
  if (value === null || value === undefined) return 'Not documented';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (PRICE_FIELDS.has(field)) return formatUnitPrice(/** @type {number} */ (value));
  if (field === 'batchDiscountPercent') return `${value}%`;
  return String(value);
}

/**
 * Formats a per-1M-token USD price without hiding meaningful decimals.
 * Documented prices can be below one cent, so keep up to four decimals.
 * @param {number|null|undefined} value
 * @returns {string}
 */
function formatUnitPrice(value) {
  if (value === null || value === undefined) return 'Not documented';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 'Not documented';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(numeric);
}

/**
 * @param {{ value: number|null|undefined }} props
 */
function PriceValue({ value }) {
  const text = formatUnitPrice(value);
  if (text === 'Not documented') {
    return <span className="text-xs text-muted-foreground">Not documented</span>;
  }
  return <span className="tabular-nums">{text}</span>;
}

/**
 * @param {{ label: string, value: string, detail?: string }} props
 */
function StatCard({ label, value, detail }) {
  return (
    <Card className="p-5">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
        {value}
      </p>
      {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
    </Card>
  );
}

function LoadingCatalogue() {
  return (
    <Card aria-busy="true">
      <CardHeader>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-72 max-w-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        {[0, 1, 2, 3, 4, 5, 6].map((row) => (
          <div key={row} className="grid grid-cols-4 gap-4 border-t border-border pt-4 first:border-0 first:pt-0">
            <Skeleton className="h-4 w-full max-w-40" />
            <Skeleton className="h-4 w-20 justify-self-end" />
            <Skeleton className="h-4 w-16 justify-self-end" />
            <Skeleton className="hidden h-4 w-24 justify-self-end sm:block" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function PricingPage() {
  useDocumentTitle('Pricing');
  const pricing = usePricing();
  const [search, setSearch] = useState('');
  const [provider, setProvider] = useState(ALL);
  const [tier, setTier] = useState(ALL);
  const [historyTarget, setHistoryTarget] = useState(/** @type {Record<string, any>|null} */ (null));
  const [historyState, setHistoryState] = useState(
    /** @type {{status: 'idle'|'loading'|'ready'|'error', data: any, error: string|null}} */ ({
      status: 'idle',
      data: null,
      error: null,
    }),
  );

  /**
   * @param {Record<string, any>} model
   */
  async function openHistory(model) {
    setHistoryTarget(model);
    setHistoryState({ status: 'loading', data: null, error: null });
    try {
      const data = await api.getPricingHistory(model.provider, model.modelId);
      setHistoryState({ status: 'ready', data, error: null });
    } catch (error) {
      setHistoryState({
        status: 'error',
        data: null,
        error: error instanceof Error ? error.message : 'Could not load price history.',
      });
    }
  }

  const providerCount = new Set(pricing.models.map((model) => model.provider)).size;

  let latestCheck = '';
  for (const model of pricing.models) {
    const time = Date.parse(model.dateChecked);
    if (Number.isNaN(time)) continue;
    if (!latestCheck || time > Date.parse(latestCheck)) latestCheck = model.dateChecked;
  }

  const filteredModels = useMemo(() => {
    const term = search.trim().toLowerCase();
    return pricing.models.filter((model) => {
      if (provider !== ALL && model.provider !== provider) return false;
      if (tier !== ALL && model.tier !== tier) return false;
      if (!term) return true;
      return (
        model.displayName.toLowerCase().includes(term) ||
        model.modelId.toLowerCase().includes(term)
      );
    });
  }, [pricing.models, search, provider, tier]);

  const filtersActive = search.trim() !== '' || provider !== ALL || tier !== ALL;

  function clearFilters() {
    setSearch('');
    setProvider(ALL);
    setTier(ALL);
  }

  const hasCatalogue = pricing.status === 'ready' && pricing.models.length > 0;
  const meterlinePercent = pricing.meterlineDiscountPercent ?? 20;
  const staleCount = pricing.freshness?.staleCount ?? 0;
  const staleAfterDays = pricing.freshness?.staleAfterDays;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pricing"
        title="Model price catalogue"
        description="Input, output and cached-input prices per 1 million tokens, from official provider documentation. Each report stores the snapshot it used."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={pricing.reload}
            disabled={pricing.status === 'loading'}
          >
            <RefreshCw
              className={`h-4 w-4 ${pricing.status === 'loading' ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        }
      />

      {pricing.status === 'loading' ? <LoadingCatalogue /> : null}

      {pricing.status === 'error' ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load the price catalogue</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{pricing.error || 'The pricing endpoint did not respond. Try again.'}</p>
            <Button type="button" variant="outline" size="sm" onClick={pricing.reload}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {hasCatalogue && staleCount > 0 ? (
        <Alert variant="warning">
          <AlertTitle>Some prices are stale</AlertTitle>
          <AlertDescription>
            {formatNumber(staleCount)} of {formatNumber(pricing.models.length)} active price
            snapshots are older than {staleAfterDays ?? 'the configured'} days. They remain visible
            for reproducibility, but verify the official source before relying on a new estimate.
          </AlertDescription>
        </Alert>
      ) : null}

      {pricing.status === 'ready' && pricing.models.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No active prices loaded"
          description="The catalogue returned no active models, so TokenPilot cannot calculate new estimates right now. No placeholder prices are shown."
          action={
            <Button type="button" variant="outline" onClick={pricing.reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          }
        />
      ) : null}

      {hasCatalogue ? (
        <>
          <section aria-labelledby="pricing-summary-heading" className="space-y-2">
            <h2 id="pricing-summary-heading" className="sr-only">
              Catalogue summary
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label="Models"
                value={formatNumber(pricing.models.length)}
                detail="Active in this catalogue"
              />
              <StatCard
                label="Providers"
                value={formatNumber(providerCount)}
                detail="Official documentation sources"
              />
              <StatCard
                label="Latest price check"
                value={latestCheck ? formatDate(latestCheck) : '—'}
                detail="Snapshots are dated per model"
              />
            </div>
            <p className="text-xs text-subtle-foreground">
              All prices are USD per 1 million tokens. Values are captured snapshots, not live quotes.
            </p>
          </section>

          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_9rem]">
              <div className="relative">
                <label htmlFor="pricing-search" className="sr-only">
                  Search models
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="pricing-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by model name or ID"
                  className="pl-9"
                />
              </div>

              <div>
                <label htmlFor="pricing-provider" className="sr-only">
                  Filter by provider
                </label>
                <Select value={provider} onValueChange={setProvider}>
                  <SelectTrigger id="pricing-provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All providers</SelectItem>
                    {PROVIDERS.map((id) => (
                      <SelectItem key={id} value={id}>
                        {PROVIDER_LABELS[id] ?? id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label htmlFor="pricing-tier" className="sr-only">
                  Filter by model tier
                </label>
                <Select value={tier} onValueChange={setTier}>
                  <SelectTrigger id="pricing-tier">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All tiers</SelectItem>
                    {MODEL_TIERS.map((id) => (
                      <SelectItem key={id} value={id}>
                        {TIER_LABELS[id] ?? id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground" aria-live="polite">
                Showing {filteredModels.length} of {pricing.models.length} models
              </p>
              {filtersActive && filteredModels.length > 0 ? (
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          </Card>

          {filteredModels.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No models match these filters"
              description="Try a different model name, provider or tier. The full catalogue is still loaded."
              action={
                <Button type="button" variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <Card>
              <CardContent className="p-0 pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Model</TableHead>
                      <TableHead className="hidden sm:table-cell">Provider</TableHead>
                      <TableHead className="text-right">Input $/1M</TableHead>
                      <TableHead className="text-right">Output $/1M</TableHead>
                      <TableHead className="hidden text-right md:table-cell">
                        Cached input $/1M
                      </TableHead>
                      <TableHead className="hidden lg:table-cell">Batch</TableHead>
                      <TableHead className="hidden lg:table-cell">Source</TableHead>
                      <TableHead className="hidden pr-5 xl:table-cell">Checked</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredModels.map((model) => (
                      <TableRow key={`${model.provider}:${model.modelId}`}>
                        <TableCell className="pl-5">
                          <p className="text-sm font-semibold text-foreground">
                            {model.displayName}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                            {model.modelId}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                model.tier === 'flagship'
                                  ? 'primary'
                                  : model.tier === 'small'
                                    ? 'outline'
                                    : 'default'
                              }
                            >
                              {TIER_LABELS[model.tier] ?? model.tier}
                            </Badge>
                            {model.isVerified !== undefined ? (
                              <Badge variant={model.isVerified ? 'teal' : 'outline'}>
                                {model.isVerified ? 'Verified' : 'Unverified'}
                              </Badge>
                            ) : null}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="mt-1.5 h-7 px-2 text-xs"
                            onClick={() => openHistory(model)}
                            aria-label={`View price history for ${model.displayName}`}
                          >
                            <History className="h-3.5 w-3.5" aria-hidden="true" />
                            History
                          </Button>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <p className="text-sm text-foreground">
                            {PROVIDER_LABELS[model.provider] ?? model.provider}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {model.provider}
                          </p>
                        </TableCell>
                        <TableCell className="text-right">
                          <PriceValue value={model.inputUsdPer1m} />
                        </TableCell>
                        <TableCell className="text-right">
                          <PriceValue value={model.outputUsdPer1m} />
                        </TableCell>
                        <TableCell className="hidden text-right md:table-cell">
                          <PriceValue value={model.cachedInputUsdPer1m} />
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {model.supportsBatch ? (
                            <Badge variant="success">
                              Documented · {model.batchDiscountPercent}% off
                            </Badge>
                          ) : (
                            <Badge variant="default">Not documented</Badge>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {model.sourceUrl ? (
                            <a
                              href={model.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline"
                              aria-label={`Open pricing source for ${model.displayName}`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              Source
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden pr-5 text-muted-foreground xl:table-cell">
                          <time dateTime={model.dateChecked}>{formatDate(model.dateChecked)}</time>
                          {model.freshness ? (
                            <div className="mt-1">
                              <Badge
                                variant={
                                  model.freshness.status === 'fresh'
                                    ? 'success'
                                    : model.freshness.status === 'stale'
                                      ? 'warning'
                                      : 'outline'
                                }
                              >
                                {model.freshness.status === 'fresh'
                                  ? 'Fresh'
                                  : model.freshness.status === 'stale'
                                    ? 'Stale'
                                    : 'Unknown age'}
                              </Badge>
                            </div>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>How to read this</CardTitle>
              <CardDescription>
                What the catalogue does and does not document, and where the assumptions begin.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Documented</span> values come from the
                provider&apos;s official pricing page. “Not documented” means the provider does not
                publish that price or benefit, so TokenPilot does not model it.
              </p>
              <p>
                Routing, downgrade and batch eligibility are conservative heuristics based on task
                type and quality requirement. They are not provider guarantees and may not apply to
                every workload.
              </p>
              <p>
                {meterlinePercent > 0
                  ? `The ${meterlinePercent}% Meterline committed-capacity discount is a configurable scenario assumption applied in reports. It is not a listed provider price.`
                  : 'The Meterline committed-capacity scenario is disabled in this deployment.'}
                {' '}
                Each active model carries its price-version id, verification flag and freshness
                status; stale prices are flagged, never silently replaced.
              </p>
              <Button asChild variant="link" className="h-auto px-0">
                <Link to="/app/new">
                  Analyze a workload with these prices
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </>
      ) : null}

      <Dialog
        open={historyTarget !== null}
        onOpenChange={(open) => {
          if (!open) setHistoryTarget(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogTitle>
            Price history — {historyTarget?.displayName ?? historyTarget?.modelId ?? 'Model'}
          </DialogTitle>
          <DialogDescription>
            Dated price versions are kept for reproducibility. Older versions are deactivated when a
            newer version is recorded and remain available here for audit.
          </DialogDescription>

          {historyState.status === 'loading' ? (
            <p className="text-sm text-muted-foreground" role="status">
              Loading price history…
            </p>
          ) : null}

          {historyState.status === 'error' ? (
            <Alert variant="destructive">
              <AlertTitle>Could not load price history</AlertTitle>
              <AlertDescription>{historyState.error}</AlertDescription>
            </Alert>
          ) : null}

          {historyState.status === 'ready' && historyState.data ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Versions</h3>
                <div className="mt-2 overflow-x-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-3">Checked</TableHead>
                        <TableHead>Effective</TableHead>
                        <TableHead className="text-right">Input</TableHead>
                        <TableHead className="text-right">Output</TableHead>
                        <TableHead className="text-right">Cached</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(historyState.data.versions ?? []).map((version) => (
                        <TableRow key={version.priceVersionId}>
                          <TableCell className="pl-3">
                            <time dateTime={version.dateChecked ?? undefined}>
                              {formatDate(version.dateChecked)}
                            </time>
                          </TableCell>
                          <TableCell>{formatDate(version.effectiveDate)}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatUnitPrice(version.inputUsdPer1m)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatUnitPrice(version.outputUsdPer1m)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatChangeValue('cachedInputUsdPer1m', version.cachedInputUsdPer1m)}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1.5">
                              <Badge variant={version.isActive ? 'success' : 'outline'}>
                                {version.isActive ? 'Active' : 'Inactive'}
                              </Badge>
                              <Badge variant={version.isVerified ? 'teal' : 'outline'}>
                                {version.isVerified ? 'Verified' : 'Unverified'}
                              </Badge>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-foreground">Recorded changes</h3>
                {Array.isArray(historyState.data.changes) && historyState.data.changes.length > 0 ? (
                  <ul className="mt-2 space-y-2">
                    {historyState.data.changes.map((change, index) => (
                      <li
                        key={`${change.fromVersionId}-${change.toVersionId}-${index}`}
                        className="rounded-md border border-border p-3 text-sm"
                      >
                        <p className="font-medium text-foreground">
                          {formatDate(change.fromDateChecked)} → {formatDate(change.toDateChecked)}
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs leading-5 text-muted-foreground">
                          {(change.changes ?? []).map((item) => (
                            <li key={item.field}>
                              <span className="font-medium text-foreground">
                                {CHANGE_FIELD_LABELS[item.field] ?? item.field}:
                              </span>{' '}
                              {formatChangeValue(item.field, item.previous)} →{' '}
                              {formatChangeValue(item.field, item.current)}
                              {typeof item.percentChange === 'number' ? (
                                <span className="ml-1">
                                  ({item.percentChange > 0 ? '+' : ''}
                                  {item.percentChange}%)
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No recorded changes between versions yet.
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
