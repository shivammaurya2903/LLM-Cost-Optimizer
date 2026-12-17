# API

Base URL (local): same origin via the Vite dev proxy (`/api`), or `http://localhost:5000` directly.
All request/response bodies are JSON. Every response
carries `x-request-id`; error envelopes repeat it for support. No deployment URL exists yet.

## Error envelope

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The request contains invalid or missing fields.",
    "details": [{ "field": "workloadLines.0.provider", "message": "Invalid option" }],
    "requestId": "…"
  }
}
```

Codes: `VALIDATION_FAILED`, `NOT_FOUND`, `RATE_LIMITED`, `PAYLOAD_TOO_LARGE`, `LLM_TIMEOUT`,
`LLM_INVALID_RESPONSE`, `LLM_UPSTREAM_ERROR`, `LLM_NOT_CONFIGURED`, `BUDGET_EXHAUSTED`,
`BUDGET_CHECK_FAILED`, `INTERNAL_ERROR`. Stack traces, SQL and upstream bodies are never returned.

## Implemented endpoints (all tested at the module/API level except DB integration)

### `GET /api/health`
Liveness only; does not touch the database.
```json
{ "status": "ok", "service": "tokenpilot-api", "uptimeSeconds": 42 }
```

### `GET /api/pricing`
Active catalogue with provenance. `Cache-Control: public, max-age=60`.
```json
{
  "models": [{
    "provider": "openai", "modelId": "gpt-6.2-sol", "displayName": "GPT-6.2 Sol",
    "tier": "mid", "inputUsdPer1m": 2, "outputUsdPer1m": 10,
    "cachedInputUsdPer1m": 0.1, "supportsCaching": true, "supportsBatch": true,
    "batchDiscountPercent": 50, "pricingUnit": "per_1m_tokens",
    "sourceUrl": "https://developers.openai.com/api/docs/pricing", "dateChecked": "2026-12-16"
  }],
  "dateChecked": "2026-12-16", "currency": "USD", "pricingUnit": "per_1m_tokens",
  "meterlineDiscountPercent": 20, "assumptions": ["…"]
}
```
No separate `/api/models`; tier metadata is merged here (documented decision).

### `POST /api/reports`
Accepts only the nine workload fields per line (no prices). The server validates with the shared Zod
schema, recomputes with the cost engine, and persists the report + workload lines in one transaction.
201 response:
```json
{ "publicId": "…22-char-id…", "report": { "…privacy-safe snapshot…" } }
```
Errors: 422 for schema/unknown-model failures, 429 rate limit, 503 when the catalogue is unseeded.
Rate limit: 20/min/IP. `intakeSource` may be `manual` or `llm_confirmed`.

Request example:
```json
{
  "intakeSource": "manual",
  "workloadLines": [{
    "provider": "openai", "modelId": "gpt-6.2-sol",
    "requestsPerMonth": 100000, "inputTokensPerRequest": 1200,
    "outputTokensPerRequest": 350, "taskType": "summarization",
    "qualityRequirement": "balanced",
    "repeatedPrefixShare": 0.4, "batchEligibleShare": 0.25
  }]
}
```

### `GET /api/reports/:publicId`
Returns `{ "report": { … } }` from the privacy allowlist sanitizer only: public id, created date,
currency, headline costs/savings/percentage, Meterline percent, pricing checked date, lever
contributions, options, thresholds, per-line provider/model/costs/eligibility/explanations,
assumptions and disclaimer. It never includes email, company, role, spend band, IP/IP hash, prompts,
notes, internal ids or raw snapshots. 404 for unknown ids, 422 for malformed ids.

### `GET /api/reports/:publicId/og.png`
Dynamic 1200×630 PNG generated from the sanitized snapshot (Satori + resvg, bundled Inter fonts),
LRU-cached per public id + pricing date. `Content-Type: image/png`, `Cache-Control: public,
max-age=3600`. Falls back to a static branded PNG if rendering fails. 422 for malformed ids.

### `GET /r/:publicId`
Server-rendered HTML public report (no JavaScript) with Open Graph and Twitter metadata,
`noindex, noarchive`, a strict CSP and escaped dynamic text. 404 renders a minimal HTML error page.
Primary user-facing share links use the SPA route (`${PUBLIC_APP_URL}/share/:id`); this endpoint
remains the server-rendered preview/OG target (`${PUBLIC_API_URL}/r/:id`). No Vercel rewrite is
configured yet.

### `POST /api/intake`
`{ "text": "…" }`, 20–4 000 characters. Returns `{ "draft": {…} }` matching the strict intake schema:
nullable unknown fields, per-field `fieldMeta { inferred, confidence?, reason? }`, assumptions,
follow-up questions, warnings. **No prices or savings.** Rate limits: 5/10 min and 20/day per IP.
Error mapping: 503 `LLM_NOT_CONFIGURED` / `BUDGET_EXHAUSTED` / `BUDGET_CHECK_FAILED`,
504 `LLM_TIMEOUT`, 422 `LLM_INVALID_RESPONSE`, 502 `LLM_UPSTREAM_ERROR`.

### `POST /api/leads`
`{ email, company?, role?, monthlySpendBand?, reportPublicId?, source? }`.
Email is normalized/validated; leads are deduped per (email, report) and stored separately from
reports. Resend notification is sent server-side (best effort; failures never fail capture). Returns
201 `{ "status": "received" }`. Rate limit: 5/hour/IP. The report link is optional and an unknown id
does not link the lead.

## Cross-cutting

- CORS: allowlist from `CLIENT_ORIGINS`; no credentials.
- Body size: 100 kb JSON cap; 20 workload lines max; shares 0–1; integer counts.
- Rate limits (in-memory, single instance): global 120/min; intake 5/10 min + 20/day; reports
  20/min; leads 5/hour; public reads 60/min. Tests raise limits.
- No IP addresses are persisted anywhere; rate limiting is in-memory only.
