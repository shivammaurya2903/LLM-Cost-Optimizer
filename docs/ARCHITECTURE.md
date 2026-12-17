# Architecture

Status: MVP implemented locally as of 2026-12-16. Deployment, CI execution and Day-6 evidence are
still pending and labeled as such.

## System shape

```
Browser (React SPA, Vercel — not deployed yet)
   │  JSON over HTTPS (server-side secrets only)
   ▼
Express API (Node.js, Render/Railway — not deployed yet)
   ├─ middleware: request id → logging → CORS → rate limit → JSON limit
   ├─ routes → controllers → services → repositories (Prisma)
   ├─ cost engine (pure JS, deterministic, 32 tests)
   ├─ LLM intake service (OpenAI-compatible, strict schema, 33 tests)
   ├─ report/privacy services + server-rendered public page + OG PNG
   └─ lead capture + Resend REST notifications (best effort)
   ▼
MySQL 8 (InnoDB) ← Prisma migrations + dated price seed (not applied locally yet)
```

## Repository layout

| Path | Purpose | Status |
|---|---|---|
| `client/` | Vite + React (JavaScript) SPA, Tailwind CSS, Recharts | Landing, workload form, intake, review, dashboard, lead/share UI built; 23 tests |
| `server/src/` | Express 5 API: routes/controllers/services/repositories, middleware, config | All planned endpoints implemented; 117 tests passing |
| `server/prisma/` | Schema, initial migration SQL, catalogue seed | Code complete; **not applied** (owner `.env` pending) |
| `shared/src/` | Zod contracts and enums used by client and server | Built; 16 tests |
| `server/test/` | Unit + API tests; 3 DB integration tests gated on `TEST_DATABASE_URL` | 117 passed, 3 skipped locally |
| `.github/workflows/ci.yml` | CI: generate → migrate → seed → lint → typecheck → test → build | Added; **never executed on GitHub** |

## Runtime flows

### Manual workload → report
1. Client loads the active catalogue via `GET /api/pricing`; provider/model selects use documented
   models only.
2. User enters up to 20 workload lines; the draft persists in `localStorage`.
3. Client validates with the shared Zod schema and posts raw workload fields — no prices.
4. Server validates again, loads active `price_versions`, runs the deterministic engine, persists
   `reports` + `workload_lines` in one transaction, and stores pricing/results snapshots.
5. Dashboard renders the stored snapshot; nothing is recomputed on read.

### Plain-English → review → report
1. `POST /api/intake` (≤4 000 chars). Rate limits and the daily LLM budget guard run before any call.
2. The server calls an OpenAI-compatible endpoint, parses/validates the response with a strict schema,
   retries once for repair, and never invents usage figures (nulls + follow-up questions instead).
3. The review screen shows inferred badges and "Needs your input" markers; confirmation is blocked
   until required fields are filled/valid.
4. Confirmed lines use the same `POST /api/reports` path with `intakeSource=llm_confirmed`.

### Public report
1. `/share/:publicId` is the SPA public report route; it reads the same privacy-safe snapshot.
2. `/r/:publicId` is server-rendered from the allowlist sanitizer (escaped, no scripts, CSP,
   `noindex`) with OG/Twitter metadata and remains the crawler/OG target.
3. `GET /api/reports/:publicId` returns the same privacy-safe snapshot.
4. `GET /api/reports/:publicId/og.png` renders a cached 1200×630 PNG (Satori + resvg, bundled Inter
   fonts) with a static fallback.

## Cost engine

Pure modules under `server/src/services/cost/`: money, routing matrix, catalogue, baseline, pipeline,
recommendations, errors, index. Fixed order: routing → downgrade → caching (realtime only) → batch →
Meterline residual. Contributions telescope exactly to total savings in nano-USD (tested). Details:
[COST_ENGINE.md](./COST_ENGINE.md).

## Security & cost-control layers

- Secrets: server-only `.env`; git-ignored; never imported into client bundles.
- Validation: shared Zod schemas at every boundary; strict LLM response schema.
- Limits: 100 kb JSON cap; 4 000-char intake; 20 lines; per-route rate limits (in-memory).
- LLM budget: pre-call spend check, `llm_usage` accounting, fail-closed when the check cannot run.
- Privacy: no IP persisted; leads in a separate table; allowlist public projection; server-rendered
  page escapes all text; logs exclude bodies/emails.
- CORS allowlist; GET/POST only; generic 404/500 messages.

## Client performance notes

- Dashboard (Recharts) is a lazy-loaded chunk; main bundle and chart chunk are separate.
- Self-hosted Inter variable font with unicode ranges; no third-party font requests.
- An agent-generated unused UI kit and 10 unused dependencies were removed to keep the dependency
  surface honest.

## Deployment topology (planned — no deployment yet)

- Frontend: Vercel project rooted at `client/`, `VITE_API_BASE_URL` set there.
- Backend: Railway (Node + MySQL) or Render + managed MySQL; `prisma migrate deploy` + seed on
  release; `GET /api/health` for health checks.
- Share links use the frontend route `${PUBLIC_APP_URL}/share/:publicId`; the API origin
  `${PUBLIC_API_URL}/r/:publicId` remains the server-rendered preview/OG target. A Vercel rewrite to
  the frontend domain is optional and not configured. No production URLs exist yet.

## Known limitations

- Rate limiting is in-memory, single-instance only.
- Cache-write premiums/TTL, off-peak discounts, regional surcharges and long-context uplifts are not
  modeled; batch and caching are never stacked.
- The Meterline 20% discount is an assignment assumption, not a provider-wide offer.
- ADR-017's explicit merge prompt between a pre-existing manual draft and an intake review is not
  implemented; the manual draft is left untouched rather than silently replaced.
- DB integration tests, CI, deployment, Lighthouse, interviews and screenshots remain unexecuted or
  uncollected.
- The pre-commit security scan reported incomplete coverage; no project-wide security certification is
  claimed.
