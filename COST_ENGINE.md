# Cost Engine

Status: **implemented and tested** (2026-12-16). Pure JavaScript modules under
`server/src/services/cost/`, covered by 32 unit tests. Formulas below describe the shipped code.

## Principles

- Deterministic pure functions; no I/O, no clock, no randomness inside the engine.
- All money math server-side. The client never sends prices.
- Optimizations are applied in a fixed order to disjoint request portions, so no token or request
  receives two discounts.
- Every assumption is disclosed; savings are estimates, never guarantees.

## Inputs

Per workload line: provider, model id, requests/month, input tokens/request, output tokens/request,
task type, quality requirement, repeated-prefix share (0–1), batch-eligible share (0–1), plus the active
priced catalogue (ADR-004). Invalid lines or unknown models raise `CostEngineError`
(`INVALID_LINE`/`UNKNOWN_MODEL`); the API maps this to a 422.

## Money representation (ADR-006)

Integer nano-USD internally:
`priceNanoPer1M = round(usdPer1M × 1e9)`;
component cost `halfUp(tokens / 1e6 × priceNanoPer1M)` (safe multiplication order);
percentage `halfUp(nano × percent / 100)`.
USD output is `toFixed(6)`. All unusable inputs return 0, never `NaN`. Because USD display rounds to
micro-dollars, printed lever lines can differ from printed totals by at most one micro-USD, while the
internal nUSD invariant is exact.

## Pipeline (fixed order)

1. **Routing** — `routingSharePercent(task, quality)%` of requests moves to the provider's
   lowest-priced small model (deterministic tie-break by model id); the remainder stays on the
   selected model. The matrix (ADR-005) is a product assumption, not measured traffic.
2. **Downgrade** — of the non-routed remainder, flagship lines move to the provider's mid model
   (small when no mid exists). Mid and small lines do not downgrade further.
3. **Caching** — only on realtime requests (`1 − batchEligibleShare`): the repeated-prefix share of
   input tokens pays the serving model's documented cached-input rate. Applies only when that rate is
   documented and below the standard input rate. Cache-write premiums and TTL misses are not modeled.
4. **Batch** — the batch-eligible share of requests is billed at the serving model's documented batch
   multiplier on input + output. Batch requests receive **no** cache discount (conservative stacking).
5. **Meterline discount** — 20% applied to the residual total. **Assignment assumption**, labeled in
   the API, UI and public report; not a provider-wide discount.

Per-lever contribution = stage cost before − stage cost after. Because contributions telescope,
`routing + downgrade + caching + batch + meterline === baseline − optimized` exactly in nUSD; a test
asserts integer equality (no tolerance). `annual = monthly × 12` exactly at nUSD precision.

## Baseline

`baseline = Σ lines [ requests × (inputTokens × inputPrice + outputTokens × outputPrice) ]`.
Zero usage yields 0 cost, 0 savings, 0% and no division-by-zero.

## Alternatives (informational)

Each line also reports a full-switch cost to the same provider's downgrade target
(`alternativeModel`). It is **not** added to the optimized total — that would double count with
routing/downgrade.

## Eligibility reasons (surfaced per line)

- **Routing** — requires a documented small tier; DeepSeek has no small tier at the 2026-12-16
  snapshot, so routing is ineligible for DeepSeek lines. A 0% matrix cell is also ineligible.
- **Caching** — requires a documented cached-input price and repeated-prefix share > 0.
- **Batch** — requires documented batch pricing (`batchDiscountPercent > 0`) and eligible share > 0.
- **Downgrade** — requires a lower tier in the same provider.

## Thresholds (honest messaging)

- `high`: monthly savings ≥ $1,000 → Meterline committed-capacity CTA.
- `limited`: savings < $50, or < 10% of baseline when baseline > 0 → honest limited-opportunity copy
  + price-drop alerts.
- `standard`: everything else.

## Units check (hand-verifiable)

100,000 requests/month; 1,200 input / 300 output tokens; `gpt-6.2-sol` at $2/$10 per 1M:
`100k × (1,200 × $2 + 300 × $10) / 1M = $540/month` baseline. (The engine's own test fixture uses
different volumes; it is not a product claim.)

## Module map

`money.js` · `routingMatrix.js` · `catalogue.js` · `baseline.js` · `pipeline.js` · `recommend.js` ·
`errors.js` · `index.js` (exports `analyzeWorkloads` + `CostEngineError`).

## What is excluded

Cache write premiums/TTL, off-peak pricing, regional surcharges, long-context uplifts, free tiers,
contracts other than the labeled Meterline assumption, and batch + cache stacking.
