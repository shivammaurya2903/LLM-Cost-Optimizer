# TokenPilot

**LLM API cost optimizer** — a free, credential-free analysis tool built for the Meterline
Web Development Internship take-home assignment. Describe LLM workloads manually or in plain English
(then review the extraction), get deterministic baseline/optimized monthly cost estimates, see
per-lever contributions and top opportunities, capture and share privacy-safe reports with real
Open Graph/Twitter previews, compare dated/versioned provider prices, and get an explainable
model-routing recommendation.

> **Status (2026-12-20 audit/repair session):** MVP + pricing-intelligence/routing/lifecycle upgrade
> implemented and verified locally. **Not deployed yet** (no live URL exists). **GitHub Actions
> workflow exists but has not executed on GitHub.** Required root documentation and audit artifacts
> are present in the working tree but **not yet committed/pushed** (owner approval required). Three
> genuine customer interviews have **not** been conducted. See
> [SUBMISSION_READINESS.md](./docs/SUBMISSION_READINESS.md) for the exact blocker list and manual
> actions. Larger platform features (gateway, live usage, observability, prompt lab, benchmarking,
> org budgets, billing, enterprise tenancy) are **not implemented** and are separated in
> [TOKENPILOT_FUTURE_ROADMAP.md](./docs/TOKENPILOT_FUTURE_ROADMAP.md).

## Screenshots (genuine local captures, 2026-12-20)

| Landing | New Analysis |
|---|---|
| ![Landing page](./docs/screenshots/landing.png) | ![Manual workload form](./docs/screenshots/new-analysis.png) |
| **Report dashboard** | **Pricing catalogue** |
| ![Cost report dashboard](./docs/screenshots/report-dashboard.png) | ![Pricing page](./docs/screenshots/pricing.png) |

Also captured: [server-rendered public report](./docs/screenshots/public-server-report.png). These are
local preview captures, not deployed-app screenshots; deployed screenshots/demo video remain owner
actions.

## Problem and target audience

Engineering teams ship AI features faster than they can model cost: mixed traffic runs on one
flagship model, repeated prompts go uncached, and background jobs are billed as real-time. Finance
sees one invoice; nobody can answer "which workload could move to a cheaper model, use caching/batch,
and what would that save?" with auditable math.

**Audience:** engineers, platform leads, founders, and Meterline committed-capacity prospects who
want a quick, defensible, credential-free first-pass estimate before touching production traffic.

## Features

- **Manual workload input** — up to 20 lines, nine fields per line (provider, model, monthly
  requests, input/output tokens per request, task type, quality requirement, repeated-prefix share,
  batch-eligible share), client + server validation, editable/removable lines, versioned localStorage
  draft with autosave flush on unload, six providers / 17 documented models (OpenAI, Anthropic,
  Google, Mistral, DeepSeek, Together AI open-weight).
- **Plain-English AI intake** — server-side OpenAI-compatible extraction with strict Zod validation,
  nulls instead of invented usage, inferred-field badges, follow-up questions, one budget-controlled
  repair, timeouts (20 s/attempt, 25 s overall), IP rate limits, manual fallback, and mandatory user
  review/edit before calculations. AI is used **only** for intake; it never computes money.
- **Hard $5/day LLM budget protection** — env rejects caps above $5, service clamps higher injected
  caps, UTC-day spend from `llm_usage`, serialized in-process budget lock, re-check before repair,
  fail-closed on DB/config failures, and conservative usage estimation when a provider omits usage.
- **Deterministic cost engine (`cost-engine-2`)** — baseline input/output cost, routing,
  downgrade, prompt caching (realtime only), batch pricing, and configurable Meterline scenario
  (default 20%, labeled assignment assumption; adjustable/disable-able). Integer nano-USD arithmetic
  and exact contribution reconciliation guarantee no double counting.
- **Results dashboard** — current/optimized monthly cost, monthly/annual savings, savings %,
  Recharts comparison + contribution charts with text alternatives, top three eligible opportunities,
  per-line explanations/eligibility, honest limited-opportunity (<$50 or <10%) and >$1,000 branches,
  explicit assumptions/disclaimer, lead capture.
- **Pricing intelligence** — dated price snapshots with source URLs, price-version IDs, effective
  dates, verification flags, freshness (`fresh`/`stale`/`unknown`), per-model history/change diffs,
  and transactional admin price updates that preserve old versions.
- **Model Router** — deterministic quality/capability/provider/budget-aware recommendation with
  explicit exclusion reasons and honest latency handling (no measured latency metadata → no
  selection when latency is required).
- **Shareable privacy-safe reports** — 128-bit unguessable public IDs, allowlist projection (no
  email/company/role/IP/prompts/notes/internal IDs), optional expiry + admin revoke/restore, 410 for
  withdrawn/expired links, server-rendered `/r/:publicId` HTML with escaped content, strict CSP,
  Open Graph/Twitter metadata, and a dynamic 1200×630 PNG. Copied share links use this OG page;
  `/share/:publicId` is the interactive SPA view.
- **Lead capture** — email validation, optional company/role/spend band, per-email+report dedupe,
  rate limiting, server-side validation, separate lead table, and best-effort Resend notifications
  (no secrets client-side; email failures don't fail capture).
- **Security hardening** — strict shared Zod schemas, CORS allowlist, defensive headers/no-store,
  timing-safe fail-closed admin bearer guard, structured logs without bodies/secrets/PII, privacy
  allowlist, CSP, parameterized Prisma access.

## Technology stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, Recharts 3, React Router 7, React Hook Form,
  Radix primitives (dialog/sheet/select where used; manual form uses styled native selects),
  JavaScript only.
- **Backend:** Node.js 22, Express 5, Prisma 6.19.3, PostgreSQL 8, Zod 4, Resend REST (native fetch).
- **Shared:** framework-agnostic enums/constants + strict Zod contracts (`shared/`).
- **Testing/CI:** Vitest 5, React Testing Library, Supertest, jsdom, GitHub Actions workflow (not yet
  executed on GitHub), `tsc --noEmit` + JSDoc checkJs.
- **Fonts:** bundled Inter variable font via `@fontsource-variable/inter`; no third-party runtime
  font/CDN calls.

## Architecture summary

```
client/   React SPA — landing, workspace (overview, manual analysis, intake, review, reports,
          model router, pricing, settings), report dashboard, interactive share page
server/   Express API + Prisma schema/migrations/seed + services (cost engine, pricing, router,
          reports/privacy, server-rendered public HTML, OG image, LLM intake, leads/email)
shared/   Enums/constants + strict Zod contracts shared by client and server
docs/     Supporting technical docs, audit artifacts, evidence, screenshots, and historical docs
```

The server recomputes every price/saving from the active catalogue and stores immutable report
snapshots. Public reads use an allowlist projection. Full diagrams and flows:
[ARCHITECTURE.md](./ARCHITECTURE.md). Cost-engine details: [docs/COST_ENGINE.md](./docs/COST_ENGINE.md).

## Local installation

**Prerequisites:** Node.js ≥ 20.19 (verified on v22.23.4 / npm 10.9.9), PostgreSQL (InnoDB), Git.

```bash
# 1. Install workspace dependencies
npm install

# 2. Configure server environment
cp server/.env.example server/.env
#    Fill DATABASE_URL (or DB_HOST/DB_USER/DB_PASSWORD/DB_NAME/DB_PORT),
#    LLM_API_KEY for plain-English intake, optional TEST_DATABASE_URL / ADMIN_API_TOKEN / Resend vars.
#    Never commit server/.env.

# 3. Configure client environment (optional in local dev; Vite proxies /api and /r/ to :5000)
cp client/.env.example client/.env
#    VITE_API_BASE_URL=            (leave empty locally; set to API origin in production)

# 4. Generate Prisma client, apply migrations, seed documented catalogue
npm run db:generate
npm run db:migrate      # dev; use npm run db:deploy in deployment
npm run db:seed

# 5. Run API (:5000) + web (:5173)
npm run dev
```

Dedicated integration-test database (optional but recommended):

```bash
# Create tokenpilot_test, then apply migrations + seed against it:
DATABASE_URL="PostgreSQL://user:pass@127.0.0.1:3306/tokenpilot_test" npx prisma migrate deploy --schema server/prisma/schema.prisma
DATABASE_URL="PostgreSQL://user:pass@127.0.0.1:3306/tokenpilot_test" npm run db:seed
# Then run integration tests with TEST_DATABASE_URL pointing at that schema:
TEST_DATABASE_URL="PostgreSQL://user:pass@127.0.0.1:3306/tokenpilot_test" npm run test:integration -w server
```

### Environment configuration

See [server/.env.example](./server/.env.example) and
[docs/ENVIRONMENT_VARIABLES.md](./docs/ENVIRONMENT_VARIABLES.md). Key variables:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` or `DB_HOST/DB_USER/DB_PASSWORD/DB_NAME/DB_PORT` | PostgreSQL application connection (app derives URL from `DB_*` when needed) |
| `TEST_DATABASE_URL` | Dedicated test schema for integration tests |
| `CLIENT_ORIGINS` | Comma-separated browser origin allowlist |
| `PORT`, `NODE_ENV` | API port / environment |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Server-side OpenAI-compatible intake endpoint/key/model |
| `LLM_INPUT_USD_PER_1M`, `LLM_OUTPUT_USD_PER_1M` | Token prices for budget accounting (must match `LLM_MODEL`) |
| `LLM_DAILY_BUDGET_USD` | Hard cap, default/max **5** USD per UTC day |
| `METERLINE_DISCOUNT_PERCENT` | Default scenario assumption, default 20, 0 disables |
| `PRICING_STALE_AFTER_DAYS` | Freshness window, default 30 |
| `ADMIN_API_TOKEN` | Optional bearer token for narrow admin endpoints (unset → 503) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `LEAD_NOTIFICATION_TO` | Optional Resend lead notifications |
| `PUBLIC_API_URL`, `PUBLIC_APP_URL` | Absolute URLs for OG metadata, server HTML links, emails |
| `VITE_API_BASE_URL` (client) | API base URL; empty uses same-origin/proxy |

Secrets are server-only and `.env*` files are git-ignored (`.env.example` is committed with
placeholders).

## Development and verification commands

```bash
npm run dev          # API + web dev servers
npm run lint         # ESLint 9 flat config
npm run typecheck    # tsc --noEmit with checkJs
npm test             # shared + server + client suites
npm run test:unit    # server unit tests
npm run build        # production client build
```

### Latest executed verification (2026-12-20)

| Check | Result |
|---|---|
| `npm run lint` | Clean |
| `npm run typecheck` | Clean |
| Standard `npm test` | **260 passed, 5 DB-gated skipped** (shared 24, server 207+5 skipped, client 29) |
| Dedicated `tokenpilot_test` integration run | **5 passed** (combined **265 passed, 0 failed**) |
| `npm run build` | Success; main JS 461.19 kB (gzip 146.86 kB), `useReport` chunk 466.64 kB (gzip 131.56 kB), CSS 44.71 kB (gzip 9.23 kB); no >500 kB warning |
| Local Lighthouse 13.9.1 mobile (prod preview) | Landing **96 / 100 / 100**; New Analysis **96 / 100 / 100** (Performance / Accessibility / Best Practices) |
| Real browser draft reload | Passed immediate-reload check in headless Chrome; 5 values + model restored |
| GitHub Actions / deployment / live Lighthouse | **Not verified** — workflow unexecuted, not deployed |
| Live LLM provider call / Resend email | **Not verified in audit** — mocked tests pass; Resend unconfigured locally |

Full evidence: [TESTS.md](./TESTS.md), [docs/SUBMISSION_EVIDENCE.md](./docs/SUBMISSION_EVIDENCE.md).
Lighthouse JSON: [docs/evidence/lighthouse-landing-local.json](./docs/evidence/lighthouse-landing-local.json),
[docs/evidence/lighthouse-new-analysis-local.json](./docs/evidence/lighthouse-new-analysis-local.json).

## API summary

Mounted under both `/api/*` (legacy) and `/api/v1/*`:

- `GET /api/health` (liveness) · `GET /api/health/ready` (DB readiness, 2 s timeout)
- `GET /api/pricing` · `GET /api/pricing/changes?limit=1..200` · `GET /api/pricing/:provider/:modelId/history`
- `POST /api/router/recommend`
- `POST /api/reports` · `GET /api/reports/:publicId` · `GET /api/reports/:publicId/og.png` · `GET /r/:publicId`
- `POST /api/intake` · `POST /api/leads`
- Admin (Bearer `ADMIN_API_TOKEN`): `POST /api/admin/pricing` ·
  `POST /api/admin/reports/:publicId/revoke|restore|expiry`

Frontend share routes: `/r/:publicId` (canonical copied link, server-rendered with OG metadata),
`/share/:publicId` (interactive SPA). Full contracts:
[docs/API_REFERENCE.md](./docs/API_REFERENCE.md).

## Live deployment

**No live deployment URL exists yet.** The GitHub repository is not deployed; do not invent one.
Planned topology and remaining manual actions (Vercel frontend, Railway/Render API, managed PostgreSQL,
env vars, migrations/seed, smoke tests, live Lighthouse) are documented in
[docs/SUBMISSION_READINESS.md](./docs/SUBMISSION_READINESS.md) and
[docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md).

## Security notes

- No provider credentials are requested or stored; the app does not proxy or alter production
  traffic. Only server-side env holds LLM/Resend/DB/admin secrets.
- Strict Zod validation at every API boundary; 100 kB JSON limit; 4,000-char intake limit; 20-line
  workload limit; token/report ceilings; parameterized Prisma queries only.
- Public reports use an explicit allowlist projection; leads live in a separate table; no IP
  persistence; logs omit bodies, emails, prompts and secrets; server-rendered HTML escapes all dynamic
  text and sets strict CSP; public pages set `noindex`.
- Rate limits: global 120/min; intake 5/10 min + 20/day; reports 20/min; leads 5/hour; public reads
  60/min. In-memory single-instance only (see limitations).
- LLM budget: hard $5/day ceiling; fail-closed checks; conservative usage estimate if provider omits
  usage; single-process lock.
- Admin guard: timing-safe SHA-256 bearer comparison; returns 503 when unconfigured. Static token is
  a stopgap until user auth/RBAC exists.
- Audit/security details: [docs/SECURITY_ARCHITECTURE.md](./docs/SECURITY_ARCHITECTURE.md),
  [docs/SECURITY_REVIEW.md](./docs/SECURITY_REVIEW.md), [docs/SUBMISSION_AUDIT_REPORT.md](./docs/SUBMISSION_AUDIT_REPORT.md).

## Known limitations

- **Not deployed; CI not executed on GitHub; live Lighthouse/Resend/LLM not verified.** These are
  external/manual blockers listed in readiness docs.
- **Three real customer interviews not conducted** — interviews cannot be fabricated; template is in
  [CUSTOMER CONVERSATIONS.md](./CUSTOMER%20CONVERSATIONS.md).
- **Git history spans four distinct calendar days** (Dec 16, 17, 19, 20) instead of the assignment's
  five; some early commit subjects are not Conventional Commits. History is not rewritten.
- Rate limiting and LLM budget lock are in-memory/single-instance; multi-instance deployments need a
  shared atomic store or a single API instance. The $5/day cap is hard-clamped regardless.
- Pricing is a dated snapshot (2026-12-16, re-verified 2026-12-20); cache-write premiums/storage,
  off-peak discounts, regional/fast/priority uplifts, long-context uplifts and batch+cache stacking
  are not modeled and are disclosed in reports.
- Routing/downgrade are price/tier heuristics, not benchmark quality claims. Context window and
  detailed capabilities are not populated (null) and are never guessed; latency-constrained router
  requests return no selection.
- Public report links are unguessable bearer links; no per-viewer authentication/passcode. No user
  accounts/tenancy; local report history is per-browser only.
- Admin endpoints use a static bearer token stopgap; pricing `listActiveWithPrevious` is N+1 per
  active model (bounded 1..200).
- No gateway, live usage ingestion, prompt lab, benchmarking, billing, or realized/invoice-verified
  savings measurement — see [TOKENPILOT_FUTURE_ROADMAP.md](./docs/TOKENPILOT_FUTURE_ROADMAP.md).

## Documentation

**Required root documents:**

[README.md](./README.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [BUILD LOG.md](./BUILD%20LOG.md) ·
[RETRO.md](./RETRO.md) · [TESTS.md](./TESTS.md) · [PRICING SOURCES.md](./PRICING%20SOURCES.md) ·
[MODEL TIERS.md](./MODEL%20TIERS.md) · [PROMPTS.md](./PROMPTS.md) · [GTM.md](./GTM.md) ·
[UNIT ECONOMICS.md](./UNIT%20ECONOMICS.md) ·
[CUSTOMER CONVERSATIONS.md](./CUSTOMER%20CONVERSATIONS.md) ·
[LANDING COPY.md](./LANDING%20COPY.md) · [METRICS.md](./METRICS.md)

**Audit & evidence artifacts:**

[SUBMISSION_AUDIT_REPORT.md](./docs/SUBMISSION_AUDIT_REPORT.md) ·
[SUBMISSION_ISSUE_MATRIX.md](./docs/SUBMISSION_ISSUE_MATRIX.md) ·
[SUBMISSION_EVIDENCE.md](./docs/SUBMISSION_EVIDENCE.md) ·
[SUBMISSION_READINESS.md](./docs/SUBMISSION_READINESS.md) ·
[REPAIR_CHANGELOG.md](./docs/REPAIR_CHANGELOG.md) ·
[TOKENPILOT_FUTURE_ROADMAP.md](./docs/TOKENPILOT_FUTURE_ROADMAP.md)

**Supporting deep-dive docs in `docs/`:** [COST_ENGINE.md](./docs/COST_ENGINE.md),
[PRICING_ENGINE.md](./docs/PRICING_ENGINE.md), [ROUTING_ENGINE.md](./docs/ROUTING_ENGINE.md),
[API_REFERENCE.md](./docs/API_REFERENCE.md), [DATABASE_DESIGN.md](./docs/DATABASE_DESIGN.md),
[SECURITY_ARCHITECTURE.md](./docs/SECURITY_ARCHITECTURE.md),
[TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md), [DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md),
[ENVIRONMENT_VARIABLES.md](./docs/ENVIRONMENT_VARIABLES.md),
[FINAL_UPGRADE_REPORT.md](./docs/FINAL_UPGRADE_REPORT.md), [CHANGELOG.md](./docs/CHANGELOG.md).
Legacy planning/supporting docs are preserved in `docs/`; root-level files above are canonical for
submission.
