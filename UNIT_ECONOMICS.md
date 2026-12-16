# Unit Economics

Status: **framework only — no measured values yet.** `[TODO]` markers indicate data that must come
from real usage, invoices or experiments. No numbers below are invented or presented as current.

## Why this matters

TokenPilot is free to analyze, has a hard daily LLM budget, and routes high-savings users toward a
Meterline committed-capacity conversation. Unit economics must show whether a free report can be
served cheaply enough to justify the acquisition loop.

## Cost side (per report / per intake)

| Cost | Formula | Value |
|---|---|---|
| LLM intake (only when plain-English is used) | `(inputTokens × LLM_input_$/1M) + (outputTokens × LLM_output_$/1M)` | `[TODO]` measured from `llm_usage` |
| Server compute per report | hosting monthly cost ÷ reports per month | `[TODO]` |
| Database storage | negligible per report (KBs of JSON + rows) | `[TODO]` after real volume |
| Email (lead notification) | Resend plan cost ÷ notifications | `[TODO]` |
| Human review/support | minutes × loaded hourly cost | `[TODO]` |

Guardrail already implemented in design: `LLM_DAILY_BUDGET_USD=5` hard cap, intake rate limits
(5/10 min, 20/day per IP), 4 000-char input cap. Worst-case LLM spend is therefore bounded per day;
the budget is fail-closed.

## Revenue side (hypotheses)

- `[HYPOTHESIS]` Primary monetization is Meterline committed-capacity agreements, not a self-serve
  subscription.
- `[HYPOTHESIS]` A qualified conversation is worth more than a paid report; the report is the wedge.
- `[TODO]` Pricing, contract sizes, and gross margin must come from Meterline, not from this repo.

## Funnel economics to measure

| Metric | Definition | Value |
|---|---|---|
| Reports per qualified lead | reports with lead ÷ reports created | `[TODO]` |
| LLM cost per confirmed intake | sum `estimated_cost_usd` ÷ confirmed intakes | `[TODO]` |
| Cost per report (infra) | monthly infra ÷ reports | `[TODO]` |
| Share rate | public report views ÷ reports created | `[TODO]` |
| High-savings share | reports with > $1 000/month savings ÷ reports | `[TODO]` |

## Break-even sketch (to be completed with real inputs)

`break_even_leads = monthly_operating_cost ÷ (lead_to_contract_rate × contract_value)`. All three
variables are `[TODO]`. This file will not be filled with speculative values.
