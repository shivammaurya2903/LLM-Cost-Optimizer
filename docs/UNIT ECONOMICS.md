# Unit Economics

Status: **transparent framework + clearly labeled illustrative scenarios.** No measured business
results, invoices, traffic, conversion rates, or Meterline contract data exist yet. Every number in
the "illustrative" tables is a hypothetical assumption chosen to show the math, **not a forecast or
real result**. Measured/verified inputs are limited to the repository's configured LLM price
assumptions and platform limits.

## 1. Measured/configured inputs (from the repository, 2026-12-20)

| Input | Value | Source / note |
|---|---:|---|
| Hard LLM daily cap | **$5.00 / UTC day** | `LLM_DAILY_BUDGET_USD=5`; env rejects >5; budget service clamps higher injected caps to 5 |
| Intake input price (default config) | $0.15 / 1M tokens | `LLM_INPUT_USD_PER_1M` default; **must match configured `LLM_MODEL`** (default model gpt-4o-mini) |
| Intake output price (default config) | $0.60 / 1M tokens | `LLM_OUTPUT_USD_PER_1M` default; same caveat |
| Max generated output tokens per attempt | 2,000 | `MAX_RESPONSE_TOKENS` |
| Attempts per intake | 1 (+ at most 1 repair) | `client.js`; repair re-checks budget |
| Intake text limit | 4,000 characters | Shared `LIMITS.intakeTextMax` |
| Provider timeouts | 20 s per attempt / 25 s overall | `REQUEST_TIMEOUT_MS`, `OVERALL_DEADLINE_MS` |
| Intake IP rate limits | 5 / 10 min, 20 / day | In-memory rate limiter (single instance) |
| Per-report storage | JSON snapshots + ≤20 workload rows | MySQL; exact bytes not measured; `[TODO]` measure in production |

**Important operational check `[TODO]`:** verify `LLM_MODEL` and the two per-1M prices in the
deployment `.env` describe the same model. If the model changes without updating token prices, the
budget estimate drifts (it remains capped at $5/day, but spend accounting becomes approximate).

## 2. Cost side — formulas and illustrative per-intake cost

### 2.1 LLM intake cost (paid only when plain-English intake is used)

Formula (matches `budgetService.recordUsage`, rounded to 6 decimals USD):

```
intake_cost_usd = (input_tokens × LLM_INPUT_USD_PER_1M + output_tokens × LLM_OUTPUT_USD_PER_1M) / 1,000,000
```

Illustrative calculations using the **default config** prices (not measured provider bills):

| Scenario (illustrative) | Input tokens | Output tokens | Formula result | Notes |
|---|---:|---:|---:|---|
| Typical extraction | 2,000 | 500 | `(2000×0.15 + 500×0.60)/1e6 = $0.000600` | `[HYPOTHETICAL]` |
| Large prompt + full output cap | 3,000 | 2,000 | `(3000×0.15 + 2000×0.60)/1e6 = $0.001650` | `[HYPOTHETICAL]` upper-bound style example |
| Missing-usage conservative fallback | `ceil(chars/2)+64` (e.g. ~3,000) | 2,000 | ~`$0.001650` at defaults | Over-counts rather than zero-counting; logged |
| Repair (second attempt) | + up to prior input | + up to 2,000 | Each attempt recorded separately; worst case ≈ 2× one attempt | Before-repair budget check |

**Implication:** at these prices, even 1,000 typical intakes cost roughly **$0.60** in LLM spend at
the default prices; the hard $5/day cap bounds worst-case daily exposure near $5 plus at most one
in-flight attempt's conservative overage. `[TODO]` replace with measured `llm_usage` averages after
deployment.

### 2.2 Infrastructure and service costs `[HYPOTHESIS]`

| Cost | Formula | Illustrative assumption (not measured) |
|---|---|---:|
| Frontend hosting (Vercel/Render static) | monthly plan ÷ reports | $0–$20 / month `[HYPOTHESIS]` |
| API hosting (Railway/Render single instance) | monthly plan | $5–$25 / month `[HYPOTHESIS]` |
| Managed MySQL 8 | monthly plan | $0–$15 / month `[HYPOTHESIS]` (smallest tier / free dev tier) |
| Email notifications (Resend) | plan ÷ notifications | $0 on free/test tier; paid plan `[TODO]` quote if volume grows |
| Storage | negligible per report (KBs of JSON + rows) | `$0.00` assumed per report `[TODO]` measure |
| Human follow-up | minutes × loaded hourly rate | `[TODO]` owner estimate |

Illustrative monthly fixed infrastructure range: **~$5–$60/month** `[HYPOTHESIS]`. This is well
below the $5/day (~$150/month) worst-case LLM cap, which is itself an upper bound, not an expected
spend; normal usage with rate limits should be far lower. `[TODO]` record actual hosting invoices.

### 2.3 Cost per report `[HYPOTHESIS]`

Manual reports cost **$0 LLM** (deterministic engine). Only plain-English intake incurs LLM cost; the
same intake can produce multiple workload lines and one report. For a mixed usage assumption of `p`
fraction of reports using intake:

```
variable_cost_per_report ≈ p × avg_intake_cost + infra_monthly / reports_per_month + email_cost_per_lead × leads_per_report
```

Example `[HYPOTHETICAL]`: `p = 0.4`, avg intake `$0.001`, 1,000 reports/month, infra `$30/month`,
10% leads at `$0.001` email equivalent:
`0.4×0.001 + 30/1000 + 0.1×0.001 = $0.0305 per report`. Not a measured result.

## 3. Revenue side — hypotheses and formulas

`[HYPOTHESIS]` TokenPilot itself is free; monetization is via Meterline committed-capacity agreements
(qualified conversations/contracts), not a self-serve subscription. Actual pricing, contract sizes,
close rates, and margins must come from Meterline. `[TODO]` obtain real values.

Definitions:

- `leads_per_month` = leads captured (email submissions; deduped per email+report).
- `qualified_rate` = share of leads that become qualified Meterline conversations.
- `close_rate` = share of qualified conversations that become signed contracts.
- `contract_value` = annual gross profit/ARR attributable to a signed committed-capacity contract.
- `cac` = acquisition cost per lead/channel (time + tooling + any paid spend).

```
qualified_conversations = leads_per_month × qualified_rate
new_contracts = qualified_conversations × close_rate
arr_added = new_contracts × contract_value
```

Illustrative scenario table `[HYPOTHETICAL — for arithmetic only; not a forecast]`:

| Parameter | Conservative | Base | Upside |
|---|---:|---:|---:|
| Reports / month | 300 | 1,000 | 3,000 |
| Intake share `p` | 0.4 | 0.4 | 0.4 |
| Leads captured / month | 9 (3% of reports) | 40 (4%) | 150 (5%) |
| Qualified conversation rate | 25% | 35% | 45% |
| Close rate on qualified | 10% | 20% | 30% |
| New contracts / month | 0.225 | 2.8 | 20.25 |
| Annual contract value (gross profit) | $5,000 | $10,000 | $20,000 |
| Illustrative ARR added / year (run-rate × 12) | ~$13.5k | ~$336k | ~$4.86M |

These rows are intentionally simple and hypothetical; `[TODO]` replace with real funnel data.

## 4. Gross margin, CAC, LTV, payback, break-even

### Gross margin

```
gross_margin = (revenue − llm_cost − hosting − email_cost − support_cost) / revenue
```

Because reports are free, "revenue" in this model is attributed contract gross profit rather than
per-report revenue. Illustrative at Base scenario: revenue $336k/yr, variable/infra/LLM/email well
under $5k/yr → gross margin high, but **unmeasured**; support/procurement costs are `[TODO]`.

### CAC and LTV

```
cac_per_contract = channel_and_tooling_cost / new_contracts
ltv_per_contract = contract_value × expected_retained_years − service_cost_per_contract
ltv_to_cac = ltv_per_contract / cac_per_contract
payback_months = cac_per_contract / (monthly_gross_profit_per_contract)
```

Illustrative `[HYPOTHETICAL]`: tooling/content spend $1,000/month, 2.8 contracts/month → CAC
≈ $357/contract; contract value $10k/year, 2-year retention, service cost $2k/year → LTV ≈ $18k;
LTV:CAC ≈ 50×; payback immediate from contract gross profit. These numbers are illustrative only;
`[TODO]` measure real channel costs, sales time, retention, and service delivery.

### Break-even

```
break_even_contracts_per_period = fixed_costs_per_period / contract_gross_profit_per_contract
break_even_leads = break_even_contracts / (qualified_rate × close_rate)
```

Illustrative `[HYPOTHETICAL]`: fixed costs $60/month ($720/year); contract gross profit $10,000/year
→ <0.1 contract/year to cover fixed tooling/infra; at qualified 35% × close 20% = 7% lead→contract,
~1.1 leads/year covers fixed infra. LLM cost is bounded by the $5/day cap; real break-even depends
almost entirely on sales/contract assumptions `[TODO]`.

## 5. ARR scenarios (clearly hypothetical)

| Scenario | Leads/month | Lead→contract | Contracts/year | Contract gross profit/year | Illustrative ARR |
|---|---:|---:|---:|---:|---:|
| Conservative | 9 | 2.5% (0.25×0.10) | 2.7 | $5,000 | ~$13.5k |
| Base | 40 | 7% (0.35×0.20) | 33.6 | $10,000 | ~$336k |
| Upside | 150 | 13.5% (0.45×0.30) | 243 | $20,000 | ~$4.86M |

**None of these are predictions or measured business results.** They exist to show the sensitivity
of outcomes to funnel conversion and contract value. The only repository-verified guardrails are:
free report analysis, a hard $5/day LLM cap, and rate limits.

## 6. What is measured vs hypothetical (summary)

| Category | Status |
|---|---|
| LLM per-token prices used for budget accounting | Configured defaults matching gpt-4o-mini (0.15/0.60 per 1M); `[TODO]` verify deployment model matches |
| $5/day cap, timeouts, token/char limits, rate limits | Implemented and tested (hard cap; single-instance lock) |
| Actual LLM spend per intake, reports/month, leads, conversions | **Not measured yet** — instrument/export after deployment |
| Hosting/MySQL/Resend invoices | **Not measured yet** — hypothetical ranges only |
| Contract value, qualified/close rates, CAC, LTV, retention, ARR | **Unknown / owner-Meterline data required** |
| Interview findings | **0 of 3 conducted** — see [CUSTOMER CONVERSATIONS.md](./CUSTOMER%20CONVERSATIONS.md) |

## 7. Next measurement steps

1. Deploy with a single API instance; confirm `.env` model prices match the actual intake model.
2. Export `llm_usage` daily totals and `reports`/`leads` counts; replace illustrative per-intake and
   funnel assumptions with measured values.
3. Record hosting/email invoices and support minutes monthly.
4. Obtain Meterline contract/trial assumptions and track qualified conversations/closed contracts
   with consent.
5. Rebuild this document with dated, sourced actuals; keep hypothetical scenarios clearly separated.
