# Cost Engine

Status: **design fixed; implementation in progress** (Day 2). This document is updated after the
engine exists, tests run, and numbers are verified. Until then, treat formulas here as the agreed
specification, not evidence of working code.

## Principles

- Deterministic pure JavaScript functions; no I/O, no clock, no randomness inside the engine.
- All money math server-side. The client never sends prices.
- Optimizations are applied in a fixed order to disjoint request portions, so no token or request
  receives two discounts.
- Every assumption is disclosed; savings are estimates, never guarantees.

## Inputs

Per workload line: provider, model id, requests/month, input tokens/request, output tokens/request,
task type, quality requirement, repeated-prefix share (0–1), batch-eligible share (0–1), plus the active
priced catalogue (ADR-004).

## Money representation (ADR-006)

Internally integer nano-USD. `price_nUSD_per_1M = round(price_usd_per_1M × 1e9)`;
component cost `round(tokens × price_nUSD_per_1M / 1e6)`. Sums are exact integers; outputs formatted to
6 decimals and stored as DECIMAL(12,6).

## Pipeline (fixed order)

Let each line be split by request shares:

1. **Routing** — a task-type × quality-requirement share `r` of requests moves to the provider's small
   model. The remainder `1 − r` stays on the selected model. `r` comes from the documented heuristic
   matrix (ADR-005), not from measured data.
2. **Downgrade** — of the non-routed remainder, flagship lines move to the provider's mid model (small
   if no mid exists). Mid and small lines do not downgrade further in this step.
3. **Caching** — only on realtime requests (`1 − b` of each model portion): the repeated-prefix share
   of input tokens pays that model's documented cached-input rate instead of the standard input rate.
   Cache-write premiums and TTL misses are not modeled.
4. **Batch** — the batch-eligible share `b` of requests is billed at the serving model's documented
   batch multiplier on input + output. Batch requests receive **no** cache discount (conservative).
5. **Meterline discount** — 20% applied to the residual total. **Assignment assumption**, labeled in
   the API, UI and reports; not an actual provider-wide discount.

Per-lever contribution = cost immediately before − cost immediately after the step. Contributions
must sum exactly to total savings; a test enforces this. `annual = monthly × 12`.

## Baseline

`baseline = Σ lines [ requests × (inputTokens × inputPrice + outputTokens × outputPrice) ]` with zero
usage handled explicitly (cost 0, savings 0, no division by zero).

## Alternatives (informational)

For each line, compute a full-switch cost to the same provider's downgrade target and expose it as
"alternative model cost". This value is **not** added to the optimized total — doing so would double
count with routing/downgrade.

## Eligibility rules

- Caching applies only where `cached_input_usd_per_1m` is documented and repeated-prefix share > 0.
- Batch applies only where `batch_discount_percent > 0` is documented for the serving model.
- Routing applies only where the provider documents a small tier; DeepSeek has no small tier at the
  2026-12-16 snapshot, so routing is ineligible for DeepSeek lines with an explicit reason.
- The dashboard explains every ineligible lever per line ("provider documents no batch pricing").

## Worked example (illustrative, not evidence)

100 000 requests/month; 1 200 input / 300 output tokens; OpenAI `gpt-6.2-sol` ($2/$10 per 1M, cached
$0.10); 40% repeated prefix; 20% batch-eligible; balanced summarization (routing share 50%).
Baseline = 100k × (1 200 × $2 + 300 × $10) / 1M = **$540/month**. The engine will show the exact
split once implemented; this paragraph exists to make the units checkable by hand.

## What is excluded

Cache write premiums/TTL, off-peak pricing, regional surcharges, long-context uplifts, free tiers,
contracts other than the labeled Meterline assumption, and batch + cache stacking.
