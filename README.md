# TokenPilot

LLM FinOps and cost-optimization platform. Enter workloads manually (or in plain English and
review the extraction) to get deterministic baseline/optimized cost estimates, per-lever
contributions, and privacy-safe shareable reports. Compare dated, versioned provider prices and
get an explainable, eligibility-first model routing recommendation.

> **Status (2026-12-20):** MVP + foundation/pricing-intelligence/routing upgrade implemented and
> tested locally. **Database layer migrated from MySQL to PostgreSQL** (Render managed PostgreSQL
> compatible) using Prisma 6 + `@prisma/adapter-pg` (`pg`); migrations, seed and the integration
> suite were verified against a temporary local PostgreSQL instance. **Not deployed yet.** CI
> workflow (PostgreSQL 16 service) exists but has not executed on GitHub. The large later-phase
> modules (LLM gateway, real-time observability, prompt lab, benchmarking, org budgets/policies,
> forecasting, enterprise auth/tenancy) are **not implemented** and are documented as planned.
> See [FINAL_UPGRADE_REPORT.md](./docs/FINAL_UPGRADE_REPORT.md) and
> [IMPLEMENTATION_PROGRESS.md](./docs/IMPLEMENTATION_PROGRESS.md) for historical evidence.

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

React 19 + Vite 8 + Tailwind CSS 4 + Recharts (JavaScript only) · Node.js + Express 5 ·
PostgreSQL 14+ (Render managed PostgreSQL) + Prisma 6 + `@prisma/adapter-pg` / `pg` · Zod 4 ·
Vitest + React Testing Library + Supertest · Resend · GitHub Actions.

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

Prerequisites: Node.js >= 20.19 and a local PostgreSQL 14+ server (database encoding **UTF8**;
Render's managed PostgreSQL is UTF8 by default). Create databases and set a single PostgreSQL
`DATABASE_URL` (plus an optional `TEST_DATABASE_URL` for integration tests). MySQL is no longer used.

```sql
-- Example local PostgreSQL setup (run as a superuser/owner; adjust names/passwords):
CREATE USER tokenpilot WITH PASSWORD 'CHANGE_ME';
CREATE DATABASE tokenpilot OWNER tokenpilot ENCODING 'UTF8' TEMPLATE template0;
CREATE DATABASE tokenpilot_test OWNER tokenpilot ENCODING 'UTF8' TEMPLATE template0;
```

1. `npm install`
2. Copy `server/.env.example` to `server/.env` and set:
   - `DATABASE_URL="postgresql://tokenpilot:CHANGE_ME@127.0.0.1:5432/tokenpilot"`
   - `TEST_DATABASE_URL="postgresql://tokenpilot:CHANGE_ME@127.0.0.1:5432/tokenpilot_test"` (optional)
   - Add `LLM_API_KEY` for plain-English intake. Resend/`ADMIN_API_TOKEN` are optional locally.
   - The app reads a single `DATABASE_URL`; `DB_HOST/DB_USER/...` from the old MySQL setup are no
     longer used. In production (`NODE_ENV=production` or `RENDER=true`), the runtime pg adapter
     enables TLS automatically (`sslmode=require`; certificates remain verified). Prisma CLI
     migrations use `DATABASE_URL` directly; append `?sslmode=require` to the Render URL if your
     instance requires an explicit mode.
3. Copy `client/.env.example` to `client/.env`.
4. Generate Prisma client and apply PostgreSQL migrations + seed:
   `npm run db:generate && npm run db:deploy && npm run db:seed`
   (use `npm run db:migrate` only for local development migrations).
5. Optional integration verification: point `TEST_DATABASE_URL` at `tokenpilot_test`, then run:
   ```bash
   DATABASE_URL="$TEST_DATABASE_URL" npm run db:deploy
   DATABASE_URL="$TEST_DATABASE_URL" npm run db:seed
   TEST_DATABASE_URL="$TEST_DATABASE_URL" npm run test:integration -w server
   ```
6. `npm run dev` (API :5000, web :5173; the web dev server proxies `/api` and `/r/` to the API)

### Deploying the API + database on Render

1. Create a **Render PostgreSQL** instance (same region as the web service) and copy its
   **Internal Database URL** (`postgresql://...`) into the web service's `DATABASE_URL`.
2. Create a Render **Web Service** from this repository:
   - Runtime: Node 22 (`NODE_VERSION=22`; `.nvmrc` is `22` at repo root and `server/`).
     **Root Directory: blank / repository root** (not `server`, because this is an npm-workspaces
     monorepo whose root lockfile, scripts and `@tokenpilot/shared` link live at the root).
   - **Build Command:**
     ```bash
     npm ci --include=dev && npm run db:generate && npm run db:deploy && npm run db:seed
     ```
     (`--include=dev` is needed because `NODE_ENV=production` makes `npm ci` omit devDependencies,
     which include the Prisma CLI.)
   - **Start Command:**
     ```bash
     npm run start -w server
     ```
   - Health check path: `/health` (DB-free liveness; `/api/health` is an alias; readiness is
     `/api/health/ready`).
   - Environment: `NODE_ENV=production`, `NODE_VERSION=22`, `DATABASE_URL`, `CORS_ORIGIN`
     (`https://tokenpilot1.netlify.app`; comma-separated supported, `FRONTEND_URL`/legacy
     `CLIENT_ORIGINS` also accepted), `PUBLIC_API_URL=https://llm-cost-optimizer-huig.onrender.com`,
     `PUBLIC_APP_URL=https://tokenpilot1.netlify.app`, LLM intake vars
     (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, matching
     `LLM_INPUT_USD_PER_1M`/`LLM_OUTPUT_USD_PER_1M`, `LLM_DAILY_BUDGET_USD<=5`), and optional
     Resend/admin vars. TLS: localhost and Render internal short-host URLs (`dpg-...-a`) connect
     without forced TLS; external `*.render.com` hosts or explicit `?sslmode=require` enable TLS.
     Certificate verification stays on by default; set `PGSSL_REJECT_UNAUTHORIZED=false` only if
     Render's managed/self-signed certificate is not in Node's trust store (or supply a trusted CA
     via `NODE_EXTRA_CA_CERTS`). Prisma CLI migrations read `DATABASE_URL` directly; prefer Render's
     Internal Database URL, or append `?sslmode=require` for an External URL. Keep the service at
     one instance while rate limits and the budget lock are in-memory.
   - The server binds `HOST` (default `0.0.0.0`) on Render's injected `PORT` (default 5000).
   - CORS allows the Netlify production origin plus any `http://localhost:*` dev origin; standard
     methods (`GET, POST, PUT, PATCH, DELETE, OPTIONS`) and `Content-Type`/`Authorization` headers
     are allowed. The API uses no cookies/sessions, so CORS `credentials` remains disabled.
   - The migrations are additive and the seed is idempotent (17 catalogue rows); re-running the
     Build Command on later deploys is safe. If you prefer migrations separate from every build,
     run `npm run db:deploy && npm run db:seed` once in the Render shell and keep
     `npm ci --include=dev && npm run db:generate` in Build Command.
3. Deploy the SPA on **Netlify** (**Base Directory blank / repository root**; do not set `client`.
   Root `netlify.toml` sets build `npm run build -w client`, publish `client/dist`,
   `NODE_VERSION=22`, `NPM_FLAGS=--include=dev`, `VITE_API_URL` and an SPA fallback redirect):
   - Netlify environment variable: `VITE_API_URL=https://llm-cost-optimizer-huig.onrender.com`
     (preferred; legacy `VITE_API_BASE_URL` also works; dev-only fallback is `http://localhost:5000`).
   - Ensure Render has `CORS_ORIGIN`/`FRONTEND_URL` containing `https://tokenpilot1.netlify.app`.
   - If deploying the frontend elsewhere, set `VITE_API_URL` to the HTTPS API origin there and add
     that site's origin to `CORS_ORIGIN`.

### Netlify frontend (production)

- Site: `https://tokenpilot1.netlify.app`
- Repository root is the Netlify base directory; `netlify.toml` sets:
  - Build command: `npm run build -w client`
  - Publish directory: `client/dist`
  - Redirect `/*` → `/index.html` (200) for SPA routes such as `/app/new`, `/report/:id`, `/share/:id`
  - `NODE_VERSION=22` and `VITE_API_URL=https://llm-cost-optimizer-huig.onrender.com` (also add the
    same `VITE_API_URL` in Netlify site environment variables)

## Quality commands

```bash
npm run lint       # ESLint 9 flat config
npm run typecheck  # tsc --noEmit with checkJs
npm test           # shared + server + client suites
npm run build      # production client build
```

Latest executed run (2026-12-20, after the PostgreSQL migration and production CORS/API URL fixes):
standard `npm test` → **278 passed, 5 DB-gated skipped** (shared 24, server 222, client 32);
dedicated PostgreSQL integration run against `tokenpilot_test` → **5 passed** (all 283 tests verified
when the test DB env is supplied); lint and type-check clean; build succeeds (main JS 462.10 kB /
gzip 147.33 kB with `VITE_API_URL` set; no >500 kB chunk warning and no localhost API URL in the
production bundle). PostgreSQL migrations (3) + seed (17 entries) were verified against a temporary
local PostgreSQL instance. Full evidence: [docs/TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md).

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
