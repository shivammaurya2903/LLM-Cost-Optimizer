# API

Base URL (local): `http://localhost:3001`. All request/response bodies are JSON. Every response
carries `x-request-id`; error envelopes repeat it for support.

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
`LLM_INVALID_RESPONSE`, `LLM_UPSTREAM_ERROR`, `BUDGET_EXHAUSTED`, `INTERNAL_ERROR`. Internal stack
traces and SQL are never returned.

## Implemented endpoints

### `GET /api/health` — implemented, tested

Liveness only; does not touch the database.

```json
{ "status": "ok", "service": "tokenpilot-api", "uptimeSeconds": 42 }
```

## Planned endpoints (not yet implemented — do not call)

| Method & path | Purpose | Status |
|---|---|---|
| `GET /api/pricing` | Active catalogue: model ids, display names, tiers, documented input/output/cached prices, cache/batch capabilities, source URL, date checked | Day 2 |
| `GET /api/models` | Model metadata/tier view (may be merged into pricing) | Day 2 |
| `POST /api/reports` | Validate workload lines, recompute server-side, persist snapshot, return `{ publicId, results }` | Day 2 |
| `GET /api/reports/:publicId` | Privacy-safe public snapshot only | Day 2 |
| `POST /api/intake` | Plain-English extraction; returns review draft with inferred flags; no pricing math | Day 3 |
| `POST /api/leads` | Email + optional company/role/spend band/report link; Resend notification | Day 5 |
| `GET /api/reports/:publicId/og.png` | Dynamic 1200×630 Open Graph image | Day 4 |
| `GET /r/:publicId` | Server-rendered public report page with OG/Twitter metadata | Day 4 |

### Intended contracts (design; will be updated when implemented)

**`POST /api/reports`**

```json
{
  "intakeSource": "manual",
  "workloadLines": [
    {
      "provider": "openai",
      "modelId": "gpt-6.2-sol",
      "requestsPerMonth": 100000,
      "inputTokensPerRequest": 1200,
      "outputTokensPerRequest": 350,
      "taskType": "summarization",
      "qualityRequirement": "balanced",
      "repeatedPrefixShare": 0.4,
      "batchEligibleShare": 0.25
    }
  ]
}
```

Server-side checks: shared Zod schema, known provider/model in the active catalogue, 1–20 lines,
integer counts, shares 0–1, no client-supplied prices accepted. Persist in one transaction.

**`POST /api/intake`** — `{ "text": "..." }`, 20–4 000 characters. Returns a draft where unknown
numbers are `null` and every inferred field carries `{ inferred, confidence?, reason? }`; clients must
show a review step before calling `/api/reports`.

**`POST /api/leads`** — `{ "email", "company?", "role?", "monthlySpendBand?", "reportPublicId?",
"source?" }`. Email normalized and validated; dedupe on `(email, report)`.

## Rate limits (in-memory, single instance)

| Scope | Limit |
|---|---|
| Global per IP | 120 / minute |
| `POST /api/intake` | 5 / 10 minutes and 20 / day |
| `POST /api/reports` | 20 / minute |
| `POST /api/leads` | 5 / hour |
| Public reads | 60 / minute |

Limits are raised in the test environment. Body size cap: 100 kb JSON. Intake text cap: 4 000 chars.
