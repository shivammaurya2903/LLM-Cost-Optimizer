# Pricing Sources

Snapshot date: **2026-12-16**. All prices are **USD per 1M tokens**, copied from the providers'
official pricing pages on that date. Values are stored in `server/prisma/catalogue.js`, seeded into
`price_versions`, and reproduced below. Nothing in this file is estimated or interpolated; where a
provider does not document a value, it is marked "not offered/not documented" and the corresponding
optimization lever is disabled for those models.

> **Volatility warning:** LLM pricing changes frequently. This is a dated research snapshot, not a
> live price feed. Every report stores the pricing snapshot used at calculation time, and
> `price_versions` keeps the source URL and date checked. Re-verify before relying on these numbers
> for invoices or contracts.

## Official sources

| Provider | Source URL | Date checked |
|---|---|---|
| OpenAI | https://developers.openai.com/api/docs/pricing | 2026-12-16 |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-16 |
| Google Gemini | https://aistudio.google.com/docs/pricing | 2026-12-16 |
| Mistral | https://docs.mistral.ai/inference/pricing | 2026-12-16 |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-16 |
| Together AI | https://www.together.ai/pricing | 2026-12-16 |

## Snapshot used by the cost engine

### OpenAI (standard tier)

| Model | Input | Cached input | Output | Prompt caching | Batch |
|---|---|---|---|---|---|
| `gpt-6.2-astra` | $8.00 | $0.40 | $40.00 | documented | 50% (batch rates are half of standard) |
| `gpt-6.2-sol` | $2.00 | $0.10 | $10.00 | documented | 50% |
| `gpt-6-luna` | $0.10 | $0.01 | $0.50 | documented | 50% |

Notes: the page lists batch rates explicitly (e.g. `gpt-6.2-sol` batch input $1.00 / output $5.00),
so a 50% multiplier is used. Long-context uplifts (above 272k tokens) are not modeled.

### Anthropic

| Model | Input | Cache read | Output | Cache write | Batch |
|---|---|---|---|---|---|
| `claude-fable-5.2` | $8.00 | $0.20 | $40.00 | 1.25× (5m) / 2× (1h) | 50% |
| `claude-sonnet-5.5` | $2.00 | $0.10 | $10.00 | 1.25× / 2× | 50% |
| `claude-haiku-5.5` (≤100k prompts) | $0.10 | $0.01 | $0.50 | 1.25× / 2× | 50% |

Notes: only **cache reads** are modeled (steady-state assumption). Cache-write premiums and TTL
misses are disclosed as unmodeled. Haiku prompts above 100k tokens are priced higher ($0.50/$2.50);
the catalogue uses the ≤100k rate and labels it.

### Google Gemini (standard tier)

| Model | Input | Cached input | Output | Prompt caching | Batch |
|---|---|---|---|---|---|
| `gemini-4-carbon` | $4.00 | $0.20 | $20.00 | implicit only | 50% |
| `gemini-3.1-pro-preview` | $2.00 (≤200k) | $0.20 | $12.00 (≤200k) | documented | 50% |
| `gemini-3.1-flash-lite` | $0.25 | $0.025 | $1.50 | documented | 50% |

Notes: Gemini 4 cached input is **implicit-only** per the page. Prices above 200k tokens for
Gemini 3.1 Pro are not modeled. A future cache-write charge on Gemini 4 (announced for 2027-01-12)
is outside this snapshot.

### Mistral

| Model | Input | Cached input | Output | Prompt caching | Batch |
|---|---|---|---|---|---|
| `mistral-large-4` | $0.70 | $0.07 | $2.10 | documented | not documented |
| `magistral-small` | $0.50 | not offered | $1.50 | not offered | not documented |
| `mistral-small-4` | $0.15 | not offered | $0.60 | not offered | not documented |

Notes: the pricing page exposes a Batch tab but **no batch prices**; batch is therefore marked
unsupported rather than assuming a discount. Regional inference (+10%) is not modeled.

### DeepSeek

| Model | Input (peak) | Cache hit | Output (peak) | Off-peak | Batch |
|---|---|---|---|---|---|
| `deepseek-v4-pro` | $1.32 | $0.044 | $3.96 | 50% lower, not modeled | not documented |
| `deepseek-flash` | $0.30 | $0.006 | $1.20 | 50% lower, not modeled | not documented |

Notes: peak (standard) rates are used so estimates stay conservative for mixed-hour workloads.
DeepSeek's off-peak discount is a different program from batch and is not modeled.

### Together AI (hosted open-weight, serverless)

| Model | Input | Cached input | Output | Prompt caching | Batch |
|---|---|---|---|---|---|
| `kimi-k3.1-pro` | $2.00 | $0.20 | $10.00 | documented | not documented |
| `glm-5.3` | $1.26 | $0.234 | $3.96 | documented | not documented |
| `glm-5.3-flash` | $0.15 | $0.03 | $0.50 | documented | not documented |

Notes: cached input is documented as a parenthetical rate; no cache TTL/storage terms are shown. The
Batch tab exposes no figures, so batch is marked unsupported. On the snapshot date the serverless
chat list did **not** include Llama-family entries (they appeared only under fine-tuning), so the
hosted open-weight requirement is satisfied with GLM models instead of inventing a Llama price.

## What the engine does not model (disclosed)

- Cache-write premiums (Anthropic 1.25×/2×), cache TTL miss rates, and provider storage fees.
- Off-peak discounts (DeepSeek), regional surcharges (Mistral +10%, Anthropic US residency 1.1×),
  and long-context uplifts (OpenAI >272k, Gemini 3.1 Pro >200k).
- Batch + caching stacking: batch requests receive the batch multiplier only (conservative).
- Free tiers, committed-use contracts, and the Meterline 20% discount (separate assignment
  assumption — see `COST_ENGINE.md`).

## Seed integrity

`server/prisma/seed.js` refuses to seed if a catalogue entry's `sourceUrl` does not match the
provider's documented source under `PROVIDER_SOURCE_URLS`. This keeps provenance checkable at the
code level.
