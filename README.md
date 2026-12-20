# TokenPilot

LLM FinOps and cost-optimization platform. Enter workloads manually (or in plain English and
review the extraction) to get deterministic baseline/optimized cost estimates, per-lever
contributions, and privacy-safe shareable reports. Compare dated, versioned provider prices and
get an explainable, eligibility-first model routing recommendation.

> **Status (2026-12-20):** MVP + foundation/pricing-intelligence/routing upgrade implemented and
> tested locally, including the DB-gated integration suite against a dedicated `tokenpilot_test`
> schema. **Not deployed yet.** CI workflow exists but has not executed on GitHub.
> Local dev MySQL migration + seed were applied on 2026-12-20. The large later-phase modules
> (LLM gateway, real-time observability, prompt lab, benchmarking, org budgets/policies,
> forecasting, enterprise auth/tenancy) are **not implemented** and are documented as planned.
> See [FINAL_UPGRADE_REPORT.md](./docs/FINAL_UPGRADE_REPORT.md) and
> [IMPLEMENTATION_PROGRESS.md](./docs/IMPLEMENTATION_PROGRESS.md) for exact evidence.

## Features

- **Manual workload input** — up to 20 lines, nine fields each, strict validation, draft
  persistence, six providers / 17 documented models.
- **Plain-English intake** — server-side OpenAI-compatible extraction with strict Zod validation,
  inferred-field markers, nulls instead of invented usage, mandatory review, manual fallback,
  rate limits and a fail-closed $5/day LLM budget.
- **Deterministic cost engine (cost-engine-2)** — routing → downgrade → caching (realtime only) →
  batch → configurable Meterline scenario; contributions sum exactly to total savings; no double
  counting; per-analysis lever enable/disable and Meterline override selectable in the New
  Analysis UI (default 20% is a labeled scenario assumption; 0 disables).
- **Pricing intelligence** — per-model price-version id, effective date, verification flag,
  freshness status (fresh/stale/unknown), version history and change diffs, authenticated admin
  manual update with history preservation; pricing UI shows freshness/verification badges, a
  stale-prices warning and a per-model history dialog with recorded changes.
- **Model Router** — deterministic, quality/capability/budget-aware recommendation (`/app/router`,
  `POST /api/router/recommend`) with eligible candidate ranking, explicit exclusion reasons,
  explanation and assumptions; capability metadata stored in DB (unknown = null, never guessed).
- **Results dashboard** — baseline vs optimized, lever charts with Recharts, top-three options,
  per-line explanations, honest limited-opportunity and >$1,000 Meterline branches.
- **Shareable reports** — unguessable public ids, allowlist privacy projection, optional expiry,
  admin revoke/restore, server-rendered public page with Open Graph/Twitter metadata and a
  dynamic 1200×630 PNG; 410 for withdrawn/expired links.
- **Lead capture** — email + optional company/role/spend band, dedupe, Resend notifications.
- **Security hardening** — defensive response headers, CORS origin allowlist, strict validation,
  timing-safe admin bearer guard for narrow admin endpoints (stopgap until RBAC/tenancy).

## Stack

React 19 + Vite 8 + Tailwind CSS 4 + Recharts (JavaScript only) · Node.js + Express 5 · MySQL 8 +
Prisma 6 · Zod 4 · Vitest + React Testing Library + Supertest · Resend · GitHub Actions.

## Layout

```
client/   React SPA (Vite) — landing, workspace (overview, analysis, intake, review, reports,
          model router, pricing, settings), report dashboard, public share page
server/   Express API + Prisma schema/migrations/seed + services (cost engine, pricing,
          routing, reports/privacy, LLM intake, leads/email)
shared/   Zod contracts and enums shared by both
docs/     Audit, architecture, pricing/routing engines, API, database, security, testing,
          deployment, environment, roadmap, progress, final upgrade report
```

## Local setup

1. `npm install`
2. Copy `server/.env.example` to `server/.env` and fill `DATABASE_URL` / `TEST_DATABASE_URL`
   (dedicated MySQL user; `tokenpilot` and `tokenpilot_test` schemas). Add `LLM_API_KEY` for the
   plain-English intake. Resend and `ADMIN_API_TOKEN` are optional locally; without the admin
   token admin endpoints return 503. New optional tuning: `METERLINE_DISCOUNT_PERCENT` (default
   20), `PRICING_STALE_AFTER_DAYS` (default 30).
3. Copy `client/.env.example` to `client/.env`.
4. `npm run db:generate && npm run db:migrate && npm run db:seed`
5. Optional integration verification: create a dedicated schema (e.g. `tokenpilot_test`), apply
   migrations and seed against it with `DATABASE_URL` set to that schema, export
   `TEST_DATABASE_URL` to that schema, then run `npm run test:integration -w server`.
6. `npm run dev` (API :5000, web :5173; the web dev server proxies `/api` and `/r` to the API)

## Quality commands

```bash
npm run lint       # ESLint 9 flat config
npm run typecheck  # tsc --noEmit with checkJs
npm test           # shared + server + client suites
npm run build      # production client build
```

Latest executed run (2026-12-20): standard `npm test` → **256 passed, 5 DB-gated skipped**
(shared 24, server 205, client 27); dedicated integration run against local `tokenpilot_test` →
**5 passed** (all 261 tests verified when test DB env is supplied); lint and type-check clean;
build succeeds (Vite reports >500 kB chunk warning). Full evidence:
[docs/TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md).

## API summary

`GET /api/health` (liveness) · `GET /api/health/ready` (DB readiness) · `GET /api/pricing` ·
`GET /api/pricing/changes` · `GET /api/pricing/:provider/:modelId/history` ·
`POST /api/router/recommend` · `POST /api/reports` · `GET /api/reports/:publicId` ·
`GET /api/reports/:publicId/og.png` · `GET /r/:publicId` · `POST /api/intake` ·
`POST /api/leads`. The same API routers are also mounted under `/api/v1/*` (legacy `/api/*`
paths remain supported).
Admin (Bearer `ADMIN_API_TOKEN`): `POST /api/admin/pricing` ·
`POST /api/admin/reports/:publicId/revoke|restore|expiry`.
The frontend share route is `/share/:publicId`. Full contracts: [API_REFERENCE.md](./docs/API_REFERENCE.md)
and [API.md](./docs/API.md).

## Important assumptions and limits

- The default 20% "Meterline committed-capacity" discount is a **scenario assumption**, labeled
  in the UI, API, snapshots and public report; it is configurable/disable-able and is not an
  actual provider-wide discount.
- TokenPilot analyzes and recommends. It never asks for provider credentials, never reroutes or
  modifies production traffic, and never guarantees savings. Measured/invoice-verified savings
  require the planned gateway/observability phases, which are not implemented.
- Routing recommendations use declared catalogue tiers and documented capabilities; benchmark
  quality/latency data is not implemented, so latency-constrained routing returns no selection.
- Caching and batch apply only where the provider documents pricing. See
  [COST_ENGINE.md](./docs/COST_ENGINE.md), [PRICING_ENGINE.md](./docs/PRICING_ENGINE.md),
  [ROUTING_ENGINE.md](./docs/ROUTING_ENGINE.md) and [PRICING_SOURCES.md](./docs/PRICING_SOURCES.md).
- Rate limiting and the intake budget lock are in-memory (single instance). Public report links
  are unguessable bearer links; they can be expired/revoked at origin but contain no PII.
- Admin endpoints use a static bearer token stopgap; full user auth/RBAC/tenancy is planned and
  blocked on a tenancy-model decision.

## Documentation

[Final Upgrade Report](./docs/FINAL_UPGRADE_REPORT.md) · [Audit](./docs/AUDIT_REPORT.md) ·
[Issue Matrix](./docs/ISSUE_MATRIX.md) · [Progress](./docs/IMPLEMENTATION_PROGRESS.md) ·
[Roadmap](./docs/IMPLEMENTATION_ROADMAP.md) · [Target Architecture](./docs/TARGET_ARCHITECTURE.md) ·
[Database Design](./docs/DATABASE_DESIGN.md) · [Pricing Engine](./docs/PRICING_ENGINE.md) ·
[Routing Engine](./docs/ROUTING_ENGINE.md) · [API Reference](./docs/API_REFERENCE.md) ·
[Security](./docs/SECURITY_ARCHITECTURE.md) · [Testing](./docs/TESTING_STRATEGY.md) ·
[Deployment](./docs/DEPLOYMENT_GUIDE.md) · [Environment Variables](./docs/ENVIRONMENT_VARIABLES.md) ·
[Changelog](./docs/CHANGELOG.md) · [Gateway (planned)](./docs/GATEWAY_GUIDE.md) ·
[Observability (planned)](./docs/OBSERVABILITY.md) · [Prompt Lab (planned)](./docs/PROMPT_LAB.md) ·
[Benchmarking (planned)](./docs/BENCHMARKING.md) · [Budgets (planned)](./docs/BUDGET_MANAGEMENT.md) ·
[Architecture](./docs/ARCHITECTURE.md) · [COST_ENGINE](./docs/COST_ENGINE.md) ·
[API](./docs/API.md) · [TESTS](./docs/TESTS.md) · [DATABASE](./docs/DATABASE.md) ·
[TECHNICAL_DECISIONS](./docs/TECHNICAL_DECISIONS.md)
