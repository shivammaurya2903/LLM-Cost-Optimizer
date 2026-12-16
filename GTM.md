# Go-To-Market

Status: **hypotheses only.** No customer interviews, surveys, or market data have been collected yet.
Nothing in this file is validated. Labels: `[HYPOTHESIS]` = untested belief; `[TODO]` = real evidence
still required.

## ICP hypotheses

- `[HYPOTHESIS]` AI product teams spending roughly $2k–$50k/month across one or more LLM providers.
- `[HYPOTHESIS]` The buyer is an engineering lead / platform owner who sees the invoice but lacks a
  repeatable way to evaluate model routing, caching and batching.
- `[HYPOTHESIS]` Finance or founders trigger the search after a month-over-month bill jump.

## Problem statement (hypothesis)

Teams cannot answer “which of our traffic should run on a cheaper model, and what would that
actually save?” without stepping through provider pricing pages, usage breakdowns and assumptions by
hand. Generic advice ignores their workload mix.

## Positioning

TokenPilot is a **deterministic workload cost analyzer**. You describe the workload (or describe it in
plain English and review the extraction); it prices the baseline and models four levers in a fixed,
non-double-counting sequence. It never touches production and never asks for provider credentials.

## Wedge

A free, shareable report with per-lever math. Sharing is the growth loop: the public report is
privacy-safe and carries the calculation assumptions, so it can travel inside a company.

## Messaging pillars

1. **Auditable** — official prices, dated snapshots, stored per report.
2. **Honest** — eligibility limits and the Meterline 20% assignment assumption are labeled, not
   buried.
3. **Safe** — no credentials, no proxying, no changes to production traffic.
4. **Specific** — per-workload explanations, not generic “save 30%” claims.

## Objections to test `[TODO]`

- “How accurate is the routing assumption?” → documented matrix; user can challenge/override inputs.
- “Why should I trust these prices?” → source URLs + date checked; snapshot per report.
- “Do you need our API keys?” → no, and there is no integration to grant.
- “Is the Meterline discount real?” → it is an assignment assumption, labeled in the product.

## Channels `[HYPOTHESIS]`

- Developer communities and AI engineering newsletters (educational breakdowns of caching/batch math).
- Shareable reports as internal-forward artifacts.
- Direct conversations with teams who submit a report and opt in to a follow-up.
- `[TODO]` No outreach happens without consent; no purchased lists.

## Funnel

Landing → workload (manual or plain-English) → report → share → optional lead capture → (if savings
> $1 000/month) Meterline committed-capacity conversation.

## What would falsify this

- Teams do not recognize their workload well enough to enter line items.
- Reports are viewed but never shared or converted.
- Interviews show the real blocker is procurement, not model selection.

Evidence will be recorded in [CUSTOMER_CONVERSATIONS.md](./CUSTOMER_CONVERSATIONS.md) and
[METRICS.md](./METRICS.md) only after it exists.
