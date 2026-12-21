# Model Tiers

TokenPilot needs a quality dimension for routing/downgrade. **No provider publishes an official
"flagship / mid / small" label**, so tiers here are **heuristic product judgments based on price
position within each provider's line-up** at the 2026-12-16 snapshot. They are not vendor benchmarks
and never claim measured quality equivalence.

- **Verified / official (2026-12-16, re-verified 2026-12-20):** provider, model ID, pricing, cached
  input rates where listed, batch program where listed, official source URL.
- **Heuristic / product judgment:** tier assignment and short quality positioning notes.
- **Not populated / unknown (explicitly null in DB):** context window, tool calling, structured
  output, streaming, input/output modalities, max output tokens. The seed stores `null` for these
  rather than guessing. The router treats unknown capabilities as *not guaranteed* and excludes a
  model when a hard capability/context/modality requirement is requested.

## Catalogue tiers

| Provider | Flagship | Mid | Small | Basis for tier judgment | Source / verification date |
|---|---|---|---|---|---|
| OpenAI | `gpt-6.2-astra` ($8/$40; cached $0.40; batch 50%) | `gpt-6.2-sol` ($2/$10; cached $0.10; batch 50%) | `gpt-6-luna` ($0.10/$0.50; cached $0.01; batch 50%) | Highest / mid / lowest price positioning among current GPT-6 text models (heuristic) | developers.openai.com/api/docs/pricing · 2026-12-16, re-verified 2026-12-20 |
| Anthropic | `claude-fable-5.2` ($8/$40; cache-read $0.20; batch 50%) | `claude-sonnet-5.5` ($2/$10; cache-read $0.10; batch 50%) | `claude-haiku-5.5` ≤100k ($0.10/$0.50; cache-read $0.01; batch 50%) | Fable > Sonnet > Haiku price positioning (heuristic); Haiku >100k rate differs | platform.claude.com/docs/en/about-claude/pricing · 2026-12-16, re-verified 2026-12-20 |
| Google Gemini | `gemini-4-carbon` ($4/$20; cached $0.20; batch 50%) | `gemini-3.1-pro-preview` ($2/$12 ≤200k; cached $0.20; batch 50%) | `gemini-3.1-flash-lite` ($0.25/$1.50; cached $0.025; batch 50%) | Price positioning: Gemini 4 > Pro > Flash-Lite (heuristic) | aistudio.google.com/docs/pricing · 2026-12-16, re-verified 2026-12-20 |
| Mistral | `mistral-large-4` ($0.70/$2.10; cached $0.07) | `magistral-small` ($0.50/$1.50; no cached rate) | `mistral-small-4` ($0.15/$0.60; no cached rate) | Large > Magistral > Small price positioning (heuristic); no batch figures listed | docs.mistral.ai/inference/pricing · 2026-12-16, re-verified 2026-12-20 |
| DeepSeek | `deepseek-v4-pro` ($1.32/$3.96 peak; cache-hit $0.044) | `deepseek-flash` ($0.30/$1.20 peak; cache-hit $0.006) | — none documented | Only two text tiers in snapshot; Flash is cheaper (heuristic); routing is ineligible for DeepSeek lines because no small tier exists | api-docs.deepseek.com/quick_start/pricing · 2026-12-16, re-verified 2026-12-20 |
| Together AI (open-weight) | `kimi-k3.1-pro` ($2/$10; cached $0.20) | `glm-5.3` ($1.26/$3.96; cached $0.234) | `glm-5.3-flash` ($0.15/$0.50; cached $0.03) | Price positioning on Together serverless list; GLM models are open-weight (heuristic) | www.together.ai/pricing · 2026-12-16, re-verified 2026-12-20 |

## Verified specifications vs heuristic classifications

| Field | Status | Where stored |
|---|---|---|
| Provider, model ID, display name | Verified identifier | `model_tiers`, `price_versions` |
| Input/output/cached prices, batch discount, cache/batch flags | Verified official snapshot (2026-12-16; re-verified 2026-12-20) | `price_versions` |
| Tier (`flagship`/`mid`/`small`) | **Heuristic** price-position judgment | `model_tiers.tier` |
| Quality notes | **Heuristic** descriptive rationale | `model_tiers.quality_notes` |
| Context window | **Not populated (null)** — listed as null in seed, not claimed | `model_tiers.context_window` |
| Streaming / tools / structured output | **Not populated (null)** — not claimed | `model_tiers.supports_*` |
| Input/output modalities, max output tokens | **Not populated (null)** — not claimed | `model_tiers.*_modalities`, `max_output_tokens` |
| Source URL / evidence URL | Official pricing page URL | `price_versions.source_url`, `model_tiers.evidence_url` |
| Date checked | 2026-12-16 | `price_versions.date_checked` |

A future benchmark/model-card enrichment can populate the nullable capability/context fields; the
current router intentionally refuses to invent them.

## How tiers are used (deterministic policy)

1. **Routing (cost engine):** a documented share of requests from the task-type × quality matrix
   moves to the provider's **small** model. No small tier (DeepSeek) → routing ineligible and
   explained. If selected model is already the small tier → ineligible.
2. **Downgrade (cost engine):** the non-routed flagship remainder moves to the provider's **mid**
   model (or small if no mid exists). Mid lines remain mid; small lines remain small.
3. **Alternative model cost:** informational full-switch cost to the one-tier-lower target; shown per
   line but never added to optimized totals.
4. **Model router policy (`QUALITY_TIER_POLICY`):** `highest` → flagship only; `high` → flagship/mid;
   `balanced` and `cost_first` → flagship/mid/small. Hard capability/context/modality requirements
   exclude unknown-capability models; latency targets return no selection until measured latency
   data exists.

## Honest limitations

- Price position is a proxy for capability, not a guarantee. A cheaper model may not meet the same
  quality bar; TokenPilot presents estimates/recommendations for evaluation, never guaranteed
  savings.
- Long-context and modality-specific pricing differences are not modeled (see
  [PRICING SOURCES.md](./PRICING%20SOURCES.md)).
- Tiers should be revisited with benchmark evidence before production-critical routing decisions.
- 17 models across six providers are a curated snapshot, not an exhaustive live model list.
