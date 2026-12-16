# Model Tiers

TokenPilot needs a quality dimension to suggest routing and downgrades. **No provider publishes an
official "flagship / mid / small" label**, so tiers in this project are **documented judgments based
on price positioning within each provider's current line-up** at the 2026-12-16 pricing snapshot.
They are product assumptions, not vendor benchmarks, and they are used only to pick a cheaper model —
they never claim measured quality equivalence.

Evidence: the official pricing pages linked in [PRICING_SOURCES.md](./PRICING_SOURCES.md), copied into
`server/prisma/catalogue.js` (seeded into `model_tiers` with `quality_notes` and `evidence_url`).

## Catalogue tiers

| Provider | Flagship | Mid | Small | Basis for tier judgment |
|---|---|---|---|---|
| OpenAI | `gpt-6.2-astra` ($8/$40) | `gpt-6.2-sol` ($2/$10) | `gpt-6-luna` ($0.10/$0.50) | Highest / mid / lowest price positioning among current GPT-6 text models |
| Anthropic | `claude-fable-5.2` ($8/$40) | `claude-sonnet-5.5` ($2/$10) | `claude-haiku-5.5` ($0.10/$0.50, ≤100k prompts) | Fable > Sonnet > Haiku price positioning in the current line-up |
| Google Gemini | `gemini-4-carbon` ($4/$20) | `gemini-3.1-pro-preview` ($2/$12) | `gemini-3.1-flash-lite` ($0.25/$1.50) | Highest-priced Gemini 4, Pro, and Flash-Lite positioning |
| Mistral | `mistral-large-4` ($0.70/$2.10) | `magistral-small` ($0.50/$1.50) | `mistral-small-4` ($0.15/$0.60) | Large > Magistral > Small price positioning |
| DeepSeek | `deepseek-v4-pro` ($1.32/$3.96 peak) | `deepseek-flash` ($0.30/$1.20 peak) | — (none documented) | Only two text tiers documented at snapshot; Flash is the cheaper tier |
| Together AI (open-weight) | `kimi-k3.1-pro` ($2.00/$10.00) | `glm-5.3` ($1.26/$3.96) | `glm-5.3-flash` ($0.15/$0.50) | Price positioning on the Together serverless list; GLM models are open-weight |

## How tiers are used (deterministic policy — see ADR-005)

1. **Routing**: a documented share of requests (depends on task type × quality requirement) is
   assumed movable to the provider's **small** model. If a provider documents no small tier
   (DeepSeek at this snapshot), routing is ineligible for those lines and the dashboard says so.
2. **Downgrade**: of the non-routed remainder, flagship lines move to the provider's **mid** model
   (or small if no mid exists). Mid lines stay mid; small lines stay small.
3. **Alternative model cost** (informational): full-switch cost to the same provider's downgrade
   target, shown per line but **not added** to the optimized total (it would double count).

Thresholds used by the routing matrix are product assumptions, documented in
[TECHNICAL_DECISIONS.md](./TECHNICAL_DECISIONS.md) (ADR-005) and [COST_ENGINE.md](./COST_ENGINE.md).

## Honest limitations

- Price position is a proxy for capability, not a guarantee. A cheaper model may not meet the same
  quality bar; TokenPilot presents recommendations for evaluation, never guaranteed savings.
- Long-context or modality-specific pricing differences are not modeled (see PRICING_SOURCES.md).
- Tier assignments should be revisited with benchmark evidence (e.g. public model cards) before
  production use; `MODEL_TIERS.md` is intentionally explicit that this snapshot is judgment-based.
