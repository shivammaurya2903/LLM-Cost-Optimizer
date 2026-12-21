# Go-To-Market

Status: **strategy hypotheses only.** No customer interviews, surveys, paid acquisition, or market
data have been collected yet (see [CUSTOMER CONVERSATIONS.md](./CUSTOMER%20CONVERSATIONS.md)).
Labels: `[HYPOTHESIS]` = untested belief; `[TODO]` = real evidence required. No fabricated customer
quotes, logos, or traction numbers appear here.

## Target market

- `[HYPOTHESIS]` Product and platform teams using paid LLM APIs at a scale where model choice,
  prompt caching, and batch timing materially affect monthly spend (roughly $2k–$50k+/month across
  one or more providers).
- `[HYPOTHESIS]` Companies evaluating Meterline-style committed-capacity agreements who need a
  defensible workload-level savings case before a procurement/contract conversation.
- Secondary audience: founders/engineers who want a quick, credential-free sanity check on where
  their LLM bill could go.

## Ideal customer profile (ICP)

- `[HYPOTHESIS]` 5–200 person AI product/engineering team with production traffic mix (support,
  extraction, summarization, classification, generation, code, reasoning).
- Has a named owner of AI infrastructure spend (platform lead, head of engineering, CTO, sometimes
  finance/FinOps partner).
- Has an invoice/usage export that shows model/provider mix but not "what if" answers by workload.
- Feels pain after a bill jump, a new model launch, or a margin/board review.
- Values privacy: unwilling to hand provider API keys to a free web tool.

## Positioning

**Category:** deterministic LLM workload cost analyzer (FinOps decision-support), not a gateway, not
an observability platform, not a credential-requiring autopilot.

**One-line:** *Describe your LLM workloads, see the deterministic monthly savings case from routing,
downgrade, caching, batching, and a labeled committed-capacity assumption — without sharing API keys.*

**Differentiators**

1. **Credential-free and non-invasive:** no provider OAuth/API keys, no production traffic changes,
   no proxy; useful before any integration.
2. **Auditable math:** fixed sequential pipeline, integer nano-USD arithmetic, per-lever
   contributions that reconcile exactly, dated snapshots with source URLs and price-version IDs.
3. **Explicit assumptions:** routing/downgrade are labeled heuristics; caching/batch eligibility
   only where documented; the default 20% Meterline committed-capacity scenario is labeled,
   adjustable, and disable-able.
4. **AI where it helps intake only:** plain-English workload extraction with strict schema, nulls
   instead of invented numbers, inferred-field badges, and mandatory review; the LLM never computes
   money.
5. **Shareable, privacy-safe reports:** unguessable links, allowlist projection (no email/company),
   server-rendered Open Graph/Twitter previews and a dynamic 1200×630 image for internal sharing.

## Value proposition

- **For engineers:** "Spend five minutes describing the workload mix instead of building a
  multi-tab spreadsheet across provider pricing pages; get per-line eligibility and lever math."
- **For finance/founders:** "See monthly and annualized savings ranges with documented assumptions
  and dated sources you can challenge, not a generic 'save 30%' claim."
- **For Meterline:** "Free educational lead magnet that surfaces teams with material estimated
  savings and invites a committed-capacity conversation."

## Acquisition channels `[HYPOTHESIS]`

| Channel | Play | Why it could work | Status |
|---|---|---|---|
| Developer/AI newsletters & communities | Educational breakdowns of caching/batch/routing math with a sample public report | High-intent audience; reports are shareable artifacts | `[TODO]` test 2–3 posts; track referral reports |
| Direct founder/engineer outreach | Personal, consent-based outreach to teams with visible AI products; offer a credential-free report | High learning per conversation; generates interviews too | `[TODO]` 20 conversations; no purchased lists |
| Shareable reports | Public report carries a "Run this analysis on your own workload" CTA | Internal forwards inside a company create new sessions | `[TODO]` measure share → new analysis conversion |
| Lead magnet co-marketing with Meterline | Meterline includes report/analysis in committed-capacity conversations | Warm audience already considering capacity deals | `[TODO]` agree attribution/consent with Meterline |
| SEO/content (long-tail pricing/model comparisons) | Dated pricing snapshots and methodology pages | Search intent for pricing/cost questions | `[TODO]` only if content stays accurate/dated |

No paid ads, scraped lists, or unsolicited bulk email planned at MVP stage.

## Distribution and launch strategy

1. **Private alpha (owner-led):** share the deployed URL with 5–10 friendly teams; collect 3 formal
   interviews using the [CUSTOMER CONVERSATIONS.md](./CUSTOMER%20CONVERSATIONS.md) protocol.
2. **Public launch checklist (after deployment + live Lighthouse):** landing page, README, sample
   public report, walkthrough demo video (real capture), and a "what it does not do" boundary section.
3. **Launch posts (when real):** "Why we built a credential-free LLM cost analyzer" with an
   anonymized real example; include methodology and limitations.
4. **Meterline handoff:** surface the high-savings (> $1,000/mo estimated) CTA and lead form; route
   leads to the owner inbox via Resend once configured. No automatic contract claims.
5. **Feedback loop:** every lead conversation feeds GTM/RETRO; every public report surfaces which
   assumptions users question.

## Lead generation and conversion funnel

```text
Landing / shared report
   → Start analysis (manual entry or plain-English intake)
   → Review / validate workload lines
   → Report dashboard (baseline, optimized, levers, top options, assumptions)
   → Share public report (server-rendered link with OG preview)
   → Lead form (email + optional company/role/spend band)
   → Meterline follow-up conversation (high-savings branch) OR price-alert/review follow-up
```

- Lead capture exists on the dashboard (all savings levels; high-savings copy = contract
  conversation; limited copy = price alerts) and on the interactive public report.
- Leads are stored separately from report snapshots; public reports never expose them.
- Target funnel metrics and instrumentation status are defined in [METRICS.md](./METRICS.md).

## Competitive positioning

| Alternative | What it does well | Gap TokenPilot targets |
|---|---|---|
| Manual spreadsheet from provider pricing pages | Transparent, flexible | Slow, error-prone, misses sequential no-double-count logic, hard to share consistently |
| LLM observability/gateway platforms | Real usage, routing, caching in production | Require API keys/traffic integration and often more setup than a pre-sales estimate; can feel invasive for a first look |
| Provider cost calculators | Simple single-model estimates | Usually single-provider, ignore workload-specific eligibility/share, no shareable privacy-safe report or lead workflow |
| Consultants/agency audits | Human judgment | Expensive/slow; TokenPilot is a free self-serve first pass that can precede a conversation |

`[HYPOTHESIS]` TokenPilot is complementary to gateways/observability: it is the quick, safe "what
could this save?" step before integration, and later can connect to measured usage.

## Messaging guardrails

- Never guarantee savings or claim measured/invoice-verified results; call them estimates.
- Always label the default 20% Meterline scenario as an assignment assumption, not a provider-wide
  discount; custom/disabled scenarios are reflected accurately in UI/API/public reports.
- State current model/price snapshot date (2026-12-16) and source URLs; stale prices are flagged.
- Do not request provider credentials or imply production traffic is changed.
- Do not claim interviews, customer logos, benchmarks, Lighthouse scores, deployment, or CI success
  until real evidence exists.

## What would falsify this strategy

- Teams cannot describe workloads accurately enough to make a report useful.
- Reports are viewed but rarely shared or converted to leads.
- Interviews show the real blocker is procurement/contract structure or engineering integration, not
  model/timing/caching choices.
- Price/assumption distrust outweighs the value of a free estimate.
