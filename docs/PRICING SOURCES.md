# Pricing Sources

Snapshot date (seed): **2026-12-16**. Audit re-verification: **2026-12-20** against the official
provider pricing pages below; all 17 model names and list prices matched the seeded values at that
time. All prices are **USD per 1M tokens**. Prices are seed data in `server/prisma/catalogue.js` and
are stored per model in `price_versions` with source URL, `date_checked`, verification flag and price
version ID. Nothing here is estimated or interpolated; where a provider does not document a value it
is marked "not documented" and the corresponding lever is ineligible.

> **Volatility/regional warning:** this is a dated research snapshot, not a live price feed. Providers
> can change prices, add regional/priority/context uplifts, or change batch/cache terms. Every report
> stores the catalogue snapshot it used; `price_versions` preserves history. Re-verify before using
> these numbers for invoices or contracts.

## Official sources and verification

| Provider | Official source URL | Date checked (seed) | Audit status 2026-12-20 |
|---|---|---|---|
| OpenAI | https://developers.openai.com/api/docs/pricing | 2026-12-16 | Verified: model names and standard/batch/cached rates present |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-16 | Verified: model names, input/output, cache-hit, batch multipliers present |
| Google Gemini | https://aistudio.google.com/docs/pricing | 2026-12-16 | Verified: model names, standard input/output, cached input present |
| Mistral | https://docs.mistral.ai/inference/pricing | 2026-12-16 | Verified: model names and standard rates; no batch figures shown |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-16 | Verified: model names, peak/off-peak input/cache-hit/output; peak rates seeded |
| Together AI | https://www.together.ai/pricing | 2026-12-16 | Verified: serverless model names/input/cached/output; no batch figures shown |

Pricing unit for every row: **USD per 1,000,000 tokens** (`per_1m_tokens`). Currency: **USD**.
`effectiveDate` in the seed equals the snapshot date (`2026-12-16`) unless an admin records a
specific effective date; the provider pages did not publish a distinct effective date for these
rates on the check date, so no separate date is claimed.

## Seeded pricing catalogue (17 models, 6 providers)

### OpenAI (standard tier)

| Model | Input | Cached input | Output | Prompt caching | Batch | Source / checked | Verification |
|---|---:|---:|---:|---|---|---|---|
| `gpt-6.2-astra` | $8.00 | $0.40 | $40.00 | documented | 50% (batch rates half standard) | developers.openai.com/api/docs/pricing · 2026-12-16 | official snapshot, re-verified 2026-12-20 |
| `gpt-6.2-sol` | $2.00 | $0.10 | $10.00 | documented | 50% | same | same |
| `gpt-6-luna` | $0.10 | $0.01 | $0.50 | documented | 50% | same | same |

Notes: batch rates are explicitly listed by OpenAI (e.g., gpt-6.2-astra $4/$20, gpt-6.2-sol $1/$5,
gpt-6-luna $0.05/$0.25), modeled as a 50% discount on input+output. Fast/Ultrafast tiers, specialized
healthcare/law variants, long-context uplifts and promotional end-dates are not modeled.

### Anthropic

| Model | Input | Cache read | Output | Cache write (not modeled) | Batch | Source / checked | Verification |
|---|---:|---:|---:|---|---|---|---|
| `claude-fable-5.2` | $8.00 | $0.20 | $40.00 | 1.25× (5m) / 2× (1h) | 50% | platform.claude.com/docs/en/about-claude/pricing · 2026-12-16 | official snapshot, re-verified 2026-12-20 |
| `claude-sonnet-5.5` | $2.00 | $0.10 | $10.00 | 1.25× / 2× | 50% | same | same |
| `claude-haiku-5.5` (≤100k prompts) | $0.10 | $0.01 | $0.50 | 1.25× / 2× | 50% | same | same |

Notes: only steady-state cache reads are modeled; cache-write premiums, TTL misses and storage are
disclosed as unmodeled. Haiku prompts above 100k tokens have higher rates ($0.50/$2.50); the catalogue
uses the ≤100k rate and labels the model accordingly. Batch is half the applicable standard rate.
Fast mode and residency multipliers are not modeled.

### Google Gemini (standard paid tier)

| Model | Input | Cached input | Output | Prompt caching | Batch | Source / checked | Verification |
|---|---:|---:|---:|---|---|---|---|
| `gemini-4-carbon` | $4.00 | $0.20 | $20.00 | implicit/documented | 50% | aistudio.google.com/docs/pricing · 2026-12-16 | official snapshot, re-verified 2026-12-20 |
| `gemini-3.1-pro-preview` | $2.00 (≤200k) | $0.20 | $12.00 (≤200k) | documented | 50% | same | same |
| `gemini-3.1-flash-lite` | $0.25 | $0.025 | $1.50 | documented | 50% | same | same |

Notes: >200k token pricing for Gemini 3.1 Pro, storage fees (e.g., per-1M-tokens-per-hour cache
storage), audio modality uplifts, and a future cache-write charge on Gemini 4 are outside this
snapshot and not modeled.

### Mistral

| Model | Input | Cached input | Output | Prompt caching | Batch | Source / checked | Verification |
|---|---:|---:|---:|---|---|---|---|
| `mistral-large-4` | $0.70 | $0.07 | $2.10 | documented | not documented | docs.mistral.ai/inference/pricing · 2026-12-16 | official snapshot, re-verified 2026-12-20 |
| `magistral-small` | $0.50 | not documented | $1.50 | not documented | not documented | same | same |
| `mistral-small-4` | $0.15 | not documented | $0.60 | not documented | not documented | same | same |

Notes: no batch figures were displayed for these models; batch is marked unsupported rather than
assuming a discount. Regional inference/priority uplifts are not modeled.

### DeepSeek

| Model | Input (peak) | Cache hit | Output (peak) | Off-peak | Batch | Source / checked | Verification |
|---|---:|---:|---:|---|---|---|---|
| `deepseek-v4-pro` | $1.32 | $0.044 | $3.96 | 50% lower, not modeled | not documented | api-docs.deepseek.com/quick_start/pricing · 2026-12-16 | official snapshot, re-verified 2026-12-20 |
| `deepseek-flash` | $0.30 | $0.006 | $1.20 | 50% lower, not modeled | not documented | same | same |

Notes: peak (standard) rates are seeded so estimates stay conservative for mixed-hour workloads.
Off-peak rates (half price) are a separate program from batch and are not modeled. Context caching
hits are documented and modeled.

### Together AI (hosted open-weight, serverless)

| Model | Input | Cached input | Output | Prompt caching | Batch | Source / checked | Verification |
|---|---:|---:|---:|---|---|---|---|
| `kimi-k3.1-pro` | $2.00 | $0.20 | $10.00 | documented | not documented | www.together.ai/pricing · 2026-12-16 | official snapshot, re-verified 2026-12-20 |
| `glm-5.3` | $1.26 | $0.234 | $3.96 | documented | not documented | same | same |
| `glm-5.3-flash` | $0.15 | $0.03 | $0.50 | documented | not documented | same | same |

Notes: no batch figures populated for these serverless rows. Geo-pinned variants and fine-tuning
prices are not modeled. Together supplies the required hosted open-weight provider category; no
Llama price was invented.

## What the engine does not model (disclosed)

- Cache-write premiums (Anthropic 1.25×/2×), cache storage fees, TTL miss rates.
- Off-peak discounts (DeepSeek), regional/priority/fast-mode uplifts, long-context uplifts
  (OpenAI >272k, Anthropic >100k Haiku, Gemini >200k Pro), audio modality uplifts.
- Batch + caching stacking: batch traffic never receives cache discounts (conservative).
- Free tiers, committed-use contracts, and the Meterline committed-capacity scenario. The Meterline
  default 20% is a separate assignment assumption, configurable/disable-able, never a provider rate.

## Seed/source integrity

- `server/prisma/seed.js` refuses to seed if a catalogue `sourceUrl` does not match the provider's
  documented source map in `server/prisma/catalogue.js`.
- `server/test/unit/catalogue.test.js` and `server/test/unit/schema.test.js` check provider coverage,
  cache/batch invariants, and seed shape.
- Admin price updates require an `http(s)` source URL, non-negative prices, cached-input price lower
  than standard input, consistent capability flags, valid dates (not future-dated), and preserve
  old versions (`isActive=false`) in a transaction.
- Audit re-verification on 2026-12-20 used the official pages listed above; this is a dated check,
  not a live billing feed.
