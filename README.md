# TokenPilot

LLM API cost optimizer. Enter your workloads (manually, or in plain English and review the
extraction) and get a deterministic estimate of baseline spend, optimized spend, per-lever
contributions, and a privacy-safe shareable report.

> **Status:** MVP implemented and tested locally. **Not deployed yet.** CI workflow exists but has not
> executed on GitHub. Database migrations/seed have not been applied locally because `server/.env` is
> owner-supplied and still absent. See [BUILD_LOG.md](./BUILD_LOG.md) and [TESTS.md](./TESTS.md) for
> the exact evidence, and [REQUIREMENTS_CHECKLIST.md](./REQUIREMENTS_CHECKLIST.md) for honest status.

## Features

- **Manual workload input** — up to 20 lines, nine fields each, validation, draft persistence,
  six providers / 17 documented models.
- **Plain-English intake** — server-side OpenAI-compatible extraction with strict Zod validation,
  inferred-field markers, nulls instead of invented usage, mandatory review, manual fallback, rate
  limits and a fail-closed $5/day LLM budget.
- **Deterministic cost engine** — routing → downgrade → caching (realtime only) → batch → Meterline
  residual; contributions sum exactly to total savings; no double counting.
- **Results dashboard** — baseline vs optimized, lever charts with Recharts, top-three options,
  per-line explanations, honest limited-opportunity and >$1,000 Meterline branches.
- **Lead capture** — email + optional company/role/spend band, dedupe, Resend notifications.
- **Shareable reports** — unguessable public ids, allowlist privacy projection, server-rendered
  public page with Open Graph/Twitter metadata and a dynamic 1200×630 PNG.

## Stack

React 19 + Vite 8 + Tailwind CSS 4 + Recharts (JavaScript only) · Node.js + Express 5 · MySQL 8 +
Prisma 6 · Zod 4 · Vitest + React Testing Library + Supertest · Resend · GitHub Actions.

## Layout

```
client/   React SPA (Vite) — pages for landing, workload, intake, review, dashboard
server/   Express API + Prisma schema/migrations/seed + services
shared/   Zod contracts and enums shared by both
```

## Local setup

1. `npm install`
2. Copy `server/.env.example` to `server/.env` and fill `DATABASE_URL` / `TEST_DATABASE_URL`
   (dedicated MySQL user; `tokenpilot` and `tokenpilot_test` schemas). Add `LLM_API_KEY` for the
   plain-English intake. Resend is optional locally.
3. Copy `client/.env.example` to `client/.env`.
4. `npm run db:generate && npm run db:migrate && npm run db:seed`
5. `npm run dev` (API :5000, web :5173; the web dev server proxies `/api` and `/r` to the API)

## Quality commands

```bash
npm run lint       # ESLint 9 flat config
npm run typecheck  # tsc --noEmit with checkJs
npm test           # shared + server + client suites
npm run build      # production client build
```

Latest executed run: **156 tests passing, 3 DB-gated skipped** (shared 16, server 117, client 23);
lint and type-check clean. MySQL integration tests run when `TEST_DATABASE_URL` is set (CI) and skip
otherwise.

## API summary

`GET /api/health` · `GET /api/pricing` · `POST /api/reports` · `GET /api/reports/:publicId` ·
`GET /api/reports/:publicId/og.png` · `GET /r/:publicId` · `POST /api/intake` · `POST /api/leads`.
The frontend share route is `/share/:publicId`. Contracts, error envelope and rate limits:
[API.md](./API.md).

## Important assumptions and limits

- The 20% "Meterline committed-capacity" discount is an **assignment assumption**, labeled in the UI,
  API and public report. It is not an actual provider-wide discount.
- TokenPilot analyzes and recommends. It never asks for provider credentials, never reroutes or
  modifies production traffic, and never guarantees savings.
- Routing eligibility is a documented task-type × quality-requirement heuristic; caching and batch
  apply only where the provider documents pricing. See [COST_ENGINE.md](./COST_ENGINE.md) and
  [PRICING_SOURCES.md](./PRICING_SOURCES.md).
- Rate limiting is in-memory (single instance). Public report links are unguessable but not
  access-controlled; they contain no PII.

## Documentation

[ARCHITECTURE](./ARCHITECTURE.md) · [DATABASE](./DATABASE.md) · [COST_ENGINE](./COST_ENGINE.md) ·
[API](./API.md) · [TESTS](./TESTS.md) · [BUILD_LOG](./BUILD_LOG.md) · [PRICING_SOURCES](./PRICING_SOURCES.md) ·
[MODEL_TIERS](./MODEL_TIERS.md) · [PROMPTS](./PROMPTS.md) · [IMPLEMENTATION_PLAN](./IMPLEMENTATION_PLAN.md) ·
[TECHNICAL_DECISIONS](./TECHNICAL_DECISIONS.md)
