# Metrics

Status: **definitions and instrumentation plan; no analytics installed and no values measured yet.**
Actual values may only be recorded with a measurement date and method.

## North-star candidate

**Reports that lead to a conversation about reducing spend.** A report is only useful if someone acts
on it; raw page views are not the goal.

## Funnel events (to instrument)

| Event | Definition | Instrumentation plan |
|---|---|---|
| `landing_view` | Landing page rendered | Client event (or server log if no analytics) |
| `workload_started` | First workload line edited | Client localStorage transition |
| `draft_persisted` | Draft saved to localStorage | Client |
| `report_created` | `POST /api/reports` succeeded | Server log + `reports` row |
| `intake_started` | Intake textarea submitted | Server log (no text content) |
| `intake_confirmed` | Review screen confirmed into calculation | Client + `reports.intake_source = llm_confirmed` |
| `report_shared` | Share URL copied or opened publicly | Public page request count (deduped by public id, no IP) |
| `lead_submitted` | `POST /api/leads` succeeded | Server log + `leads` row |
| `meterline_cta_click` | High-savings CTA clicked | Client event |

Privacy rules: aggregate counts only; no IP storage; no raw prompts in analytics; email never sent to
a third-party analytics service.

## Product-quality metrics

- Intake schema-rejection rate and timeout rate (server logs).
- Daily LLM spend vs the $5 cap (`llm_usage`).
- Percentage of reports where all five levers are ineligible (honesty check: are we telling people
  “not much to save”?).
- Median time from landing to report.

## Business metrics

- Lead conversion by savings band.
- Share rate per report.
- Repeat usage (same browser draft / report creation after 7 days) — only if privacy-safe.

## Actuals

| Metric | Value | Measured on | Method |
|---|---|---|---|
| — | *none yet* | — | — |

No fabricated numbers. This table is filled after deployment and real traffic.
