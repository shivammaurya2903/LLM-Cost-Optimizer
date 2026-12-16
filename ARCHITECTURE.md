# Architecture

Status: reflects the implementation as of 2026-12-16 (Day 1). Pending pieces are labeled.

## System shape

```
Browser (React SPA, Vercel)
   │  JSON over HTTPS (server-side secrets only)
   ▼
Express API (Node.js, Render or equivalent)
   ├─ middleware: request id → logging → CORS → rate limit → JSON limit
   ├─ routes → controllers → services → repositories (Prisma)
   ├─ cost engine (pure JS, deterministic)         [Day 2]
   ├─ LLM intake service (OpenAI-compatible)        [Day 3]
   ├─ public report renderer + OG PNG               [Day 4]
   └─ Resend email notifications                    [Day 5]
   ▼
MySQL 8 (InnoDB) ← Prisma migrations + dated price seed
```

## Repository layout

| Path | Purpose | Status |
|---|---|---|
| `client/` | Vite + React (JavaScript) SPA, Tailwind CSS, Recharts | Landing + workload form built; dashboard/review/public views pending |
| `server/src/` | Express 5 API, middleware, config validation | Health + shell built; report/intake/lead endpoints pending |
| `server/prisma/` | Schema, migration SQL, catalogue seed | Schema + initial migration + seed written; applied once owner `.env` exists |
| `shared/src/` | Zod contracts and enums used by client and server | Built and tested |
| `server/test/` | Vitest unit + API tests; integration tests gated on DB | 12 server tests passing |
| `.github/workflows/` | CI: lint, type-check, tests, build | Pending (Day 5) |

## Runtime flows

### Manual workload → report
1. Client loads the active catalogue via `GET /api/pricing` and renders provider/model selects.
2. User enters up to 20 workload lines; the draft is saved to `localStorage`.
3. Client validates with the shared Zod schema and `POST /api/reports` with raw workload fields
   (no prices).
4. Server validates again, loads the active `price_versions`, runs the deterministic cost engine,
   persists `reports` + `workload_lines` in one transaction, and stores pricing/results snapshots.
5. Client navigates to `/report/:publicId`; the dashboard renders the stored snapshot.

### Plain-English → review → report
1. `POST /api/intake` with ≤4 000 characters. Rate limits and the daily LLM budget guard run first.
2. The LLM extracts JSON; the server parses and validates it with a strict Zod schema. Unknown usage
   numbers must be `null`; inferred fields carry metadata.
3. The review screen requires explicit confirmation and manual completion of null fields.
4. Confirmed lines go through the same `POST /api/reports` path.

### Public report
1. `/r/:publicId` is rendered server-side (escaped, no scripts) from an **allowlist** projection.
2. `GET /api/reports/:publicId` returns the same privacy-safe snapshot; the OG image endpoint renders
   a PNG with Satori/resvg and caches it.

## Cost engine (deterministic)

Pure modules under `server/src/services/cost/` (planned). Fixed order: routing → downgrade →
caching (realtime only) → batch → Meterline residual discount. Contributions are marginal deltas and
must sum to total savings. Details and assumptions: [COST_ENGINE.md](./COST_ENGINE.md) and
[TECHNICAL_DECISIONS.md](./TECHNICAL_DECISIONS.md).

## Security & cost-control layers

- Secrets: `server/.env` only; `.env` files are git-ignored; keys never imported into client bundles.
- Validation: shared Zod schemas at the boundary (`validateBody` middleware); strict LLM schema.
- Limits: 100 kb JSON body cap; 4 000-char intake; 20 workload lines; per-route rate limits.
- LLM budget: pre-call daily spend check, usage recorded in `llm_usage`; intake fails closed without
  accounting.
- Privacy: no IP persisted; leads stored separately; public output allowlist; logs exclude bodies and
  emails.
- CORS: allowlist from `CLIENT_ORIGINS`; only GET/POST needed.

## Deployment topology (planned — no deployment yet)

- Frontend: Vercel (`client/`), `VITE_API_BASE_URL`, optional `/r/*` rewrite to the API.
- Backend: Railway (Node + MySQL) or Render + managed MySQL; `prisma migrate deploy` on release.
- No production URLs exist yet; none are claimed in this repository.

## Known limitations

- Rate limiting is in-memory, adequate for a single instance only.
- Cache-write premiums, TTL misses, off-peak discounts, regional surcharges and long-context uplifts
  are not modeled.
- The Meterline 20% discount is an assignment assumption, not a provider-wide offer.
- Full security scanning was not completed by the pre-commit hook (its library source scan exceeded
  its limit); no project-wide security certification is claimed.
