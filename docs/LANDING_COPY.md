# Landing Copy

This file mirrors the copy shipped on the landing page (`client/src/pages/LandingPage.jsx`). Update
both together. No customer quotes, logos, counts, or benchmark claims appear here — none have been
collected.

## Hero

- Eyebrow: `LLM cost analysis · no credentials required`
- H1: **Your LLM bill is hiding four savings levers.**
- Subhead: *TokenPilot turns a workload profile into a deterministic cost estimate: what you pay
  today, what the same work could cost with routing, caching, and batch processing — and exactly
  which assumptions produced the gap.*
- Primary CTA: **Analyze a workload** (`/app/new`)
- Secondary CTA: **Describe it in plain English** (`/app/new/describe`)
- Micro-trust: No provider API keys · No production changes · Dated pricing sources · Estimates, not
  promises

## Illustrative card (sample data, explicitly labeled)

- Current monthly spend: $4,820
- Estimated optimized: $3,410
- Estimated monthly savings: $1,410 (≈ $16,920 annualized · 29.3%)
- Lever bars: Routing $640 · Batch $410 · Caching $360
- Footnote: Includes the 20% Meterline committed-capacity assumption on the residual. Estimates are
  not guarantees.
- Badge: **sample data, not yours** / “Illustrative example”

## Problem

**Cost decisions are spread across teams that don’t share a spreadsheet.**

Engineering ships features. Finance sees the invoice. Nobody owns the question: “which traffic
actually needs the expensive model?” Most optimization advice is generic — your workload is not.

1. **Mixed traffic, one model** — Classification jobs and long-form reasoning often run on the same
   flagship model because that is how the product grew.
2. **Invisible reuse** — Stable system prompts and RAG context repeat on every call. If they fit a
   provider cache, most teams never measure it.
3. **Timing is unmanaged** — Nightly enrichment and back-office jobs do not need real-time latency —
   but they are billed as if they do.

## How it works

**Three steps, one deterministic calculation.**

1. **Describe the workload** — Requests per month, token counts, task type, quality bar, reuse and
   batch eligibility. Prefer prose? Plain-English intake extracts the same fields for review.
2. **Review the assumptions** — Inferred fields are marked. Unknown numbers stay blank instead of
   being invented. Nothing is priced until you confirm.
3. **Read the math** — A server-side engine applies optimizations in a fixed order, so no token is
   discounted twice. Monthly/annual estimates, per-lever contributions, shareable report.

## Product capabilities

- **Cost comparison** — Current spend against optimized spend, per line and in total.
- **Lever attribution** — Every saving is attributed to the lever that produced it.
- **Model comparison table** — Official token prices for the exact model IDs you select.
- **Privacy-safe sharing** — Public links expose the estimate, never credentials or account data.

## Levers

**Four levers, plus one clearly labeled assumption.**

- **Intelligent routing (Model choice)** — Send traffic that does not need the flagship model to a
  smaller model in the same provider. Eligibility depends on task type and quality bar.
- **Model downgrade (Model choice)** — Move non-routed flagship traffic to a mid-tier model using
  official prices for the exact model IDs selected.
- **Prompt caching (Input tokens)** — Cached input rates apply only where providers document them.
- **Batch processing (Timing)** — Batch multipliers apply only where providers document batch
  pricing; everything else is marked ineligible.

**Meterline 20% committed-capacity discount — an assignment assumption.** Results apply an
additional 20% to the residual optimized cost to model a committed-capacity agreement. It is not an
actual provider-wide discount and is labeled in every report.

## Boundaries

**What TokenPilot will not do.**

- **Connect to your provider account** — No API keys, no OAuth, no billing access.
- **Modify production traffic** — No proxying, rerouting, or gateway changes.
- **Guarantee savings** — Every number is an estimate; eligibility assumptions are documented.
- **Hide the Meterline assumption** — Labeled in the UI, API response, and report.

## FAQ

- **Do I need to connect my provider account?** No. Workload profile only; prices are documented
  snapshots.
- **Does TokenPilot change my production traffic?** No. Analysis and recommendations only.
- **Are the savings guaranteed?** No. Estimates depend on inputs, snapshot prices, and modeling
  assumptions. Meterline 20% is an assignment assumption.
- **Where do the prices come from?** Official provider pages checked 2026-12-16, with source URLs;
  each report stores its snapshot.
- **How accurate is the plain-English intake?** It extracts structure, never invents usage figures;
  missing values are flagged for review; manual entry always available.

## Final CTA

**Start with the workload you already know.**
Five minutes of input, a deterministic estimate, and a report you can share with finance or your
platform team.
Button: **Analyze your LLM spend** (`/app/new`)
