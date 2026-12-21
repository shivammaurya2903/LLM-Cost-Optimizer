# TokenPilot Architecture

Status: reflects the repository after the 2026-12-20 submission audit/repair session. Local runtime,
tests, DB integration, browser checks, and local Lighthouse runs are verified; production deployment
and a live Lighthouse run are still pending owner credentials (see [SUBMISSION_READINESS.md](./docs/SUBMISSION_READINESS.md)).

## 1. System overview

TokenPilot is an npm-workspaces monorepo with three packages:

```mermaid
flowchart LR
  U[Engineer / founder] -->|HTTPS| WEB[React 19 SPA<br/>Vite 8 + Tailwind 4]
  CRAWLER[Social crawler / browser] -->|GET /r/:publicId| SSR[Express server-rendered<br/>public report HTML]
  WEB -->|JSON /api/* and /api/v1/*| API[Express 5 API<br/>Node.js 22]
  WEB -->|GET /r/:publicId| SSR
  SSR --> API
  API --> SVC[Services<br/>cost engine · pricing · router · LLM intake · reports · leads]
  SVC --> PRISMA[Prisma 6 + @prisma/adapter-pg / pg]
  PRISMA --> DB[(PostgreSQL 14+<br/>Render managed PostgreSQL<br/>6 tables)]
  SVC -->|optional, server-side only| LLM[OpenAI-compatible LLM endpoint]
  SVC -->|optional, best effort| RESEND[Resend REST API]
```

| Package | Path | Responsibility |
|---|---|---|
| Client | `client/` | React SPA: landing, workspace (overview, manual analysis, plain-English intake, review, reports, model router, pricing, settings), report dashboard, interactive public report, lead forms |
| Server | `server/` | Express API: validation, rate limits, cost engine, pricing intelligence, router engine, LLM intake + budget guard, report/privacy projection, server-rendered HTML, OG image, leads/email |
| Shared | `shared/` | Framework-agnostic enums/constants and strict Zod 4 contracts. Server imports schemas from the root export; client pages that only need enums import `@tokenpilot/shared/enums` to avoid shipping Zod on unrelated routes |
| Database | `server/prisma/` | PostgreSQL schema, three additive PostgreSQL migrations, idempotent seed for 6 providers / 17 models (pricing snapshot 2026-12-16); runtime via `@prisma/adapter-pg` (`pg`) |
| Tests | `server/test/`, `client/src/**/*.test.*`, `shared/src/*.test.js` | Vitest unit/API tests, DB-gated PostgreSQL integration tests, React Testing Library tests |

## 2. Frontend architecture

- **Stack:** React 19, Vite 8, Tailwind CSS 4, Recharts 3, Radix primitives for dialog/sheet/select (the
  manual workload form uses lightweight styled native selects to keep its JS payload small), React
  Hook Form, React Router 7. JavaScript only; `tsc --noEmit` with `allowJs`/`checkJs` is the type gate.
- **Routing (`client/src/App.jsx`):**
  - Public marketing: `/` (landing), catch-all not found.
  - Workspace under `WorkspaceLayout`: `/app`, `/app/new`, `/app/new/describe`, `/app/review`,
    `/app/reports`, `/app/router`, `/app/pricing`, `/app/settings`, `/report/:publicId`.
  - Public interactive report: `/share/:publicId`.
  - Legacy redirects: `/workload` → `/app/new`, `/intake` → `/app/new/describe`, `/review` → `/app/review`.
  - Route splitting loads secondary workspace pages on demand. The landing page and New Analysis page
    are in the initial bundle so both primary journeys paint without a lazy-chunk waterfall. Main JS
    is 461.19 kB (gzip 146.86 kB); Recharts lives in the lazy report chunk (`useReport`, 466.64 kB /
    gzip 131.56 kB).
- **State and persistence:**
  - Manual workload draft: versioned `localStorage` envelope (`tokenpilot.draft.v1`), autosave
    debounced 250 ms, flushed synchronously on unmount, `pagehide`, and `beforeunload` so a quick
    reload cannot lose the last edit. Invalid stored envelopes fall back to a fresh form.
  - Plain-English draft: strict-schema-validated `sessionStorage` draft (`tokenpilot.intakeDraft.v1`)
    between intake and review.
  - Local report history: privacy-safe public summaries only (`tokenpilot.reports.v1`), max 25.
  - Preferences: `tokenpilot.preferences.v1`.
- **API client (`client/src/lib/api.js`):** `API_BASE` comes from `VITE_API_BASE_URL` (empty in local
  dev, where Vite proxies `/api` and `/r/` to `127.0.0.1:5000`). Every request uses JSON and maps
  server envelopes to `ApiError` with code/status/requestId.
- **Share links (`client/src/lib/reportLinks.js`):** copied public links point to the server-rendered
  `/r/:publicId` page so social previews get real Open Graph/Twitter metadata. A secondary
  "Interactive report" link opens the richer SPA `/share/:publicId` view.
- **Accessibility:** semantic landmarks, skip links, labeled fields/hints/errors (`aria-invalid`,
  `aria-describedby`), focus-visible rings, keyboard-accessible Radix dialogs/sheets, chart
  `role="img"` summaries + accessible legends/tables, reduced-motion support, and contrast tokens
  adjusted in this audit (muted/subtle/success/teal/danger). Local Lighthouse accessibility: 100 on
  landing and New Analysis.

## 3. Backend architecture

Request pipeline in `server/src/app.js`:

1. `requestId` (UUID, response header `x-request-id`; no PII).
2. `requestLogger` (one structured JSON line; path without query, status, duration; no bodies/IPs).
3. `securityHeaders` (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
   `Permissions-Policy`, production HSTS, `Cache-Control: no-store` for `/api/`).
4. CORS allowlist from `CORS_ORIGIN`/`CORS_ORIGINS`/`FRONTEND_URL`/legacy `CLIENT_ORIGINS` plus
   default `https://tokenpilot1.netlify.app` and local `http://localhost:*` (methods GET/POST/PUT/
   PATCH/DELETE/OPTIONS; `Content-Type, Authorization`; trailing slashes normalized; credentials off).
5. Global in-memory rate limit + 100 kB JSON body cap.
6. Health/readiness, versioned router mounts, public HTML routes, 404, centralized error handler.

Layering: `routes/` → `controllers/` → `services/` → `repositories/` (Prisma only) with
`middleware/` and `lib/` (config, logger, HttpError, Prisma client). Routes are mounted under both
`/api/*` (legacy) and `/api/v1/*`:

| Area | Endpoints |
|---|---|
| Health | `GET /api/health` (liveness), `GET /api/health/ready` (DB ping with 2 s timeout → 200/503) |
| Pricing | `GET /api/pricing`, `GET /api/pricing/changes?limit=1..200`, `GET /api/pricing/:provider/:modelId/history` |
| Reports | `POST /api/reports`, `GET /api/reports/:publicId`, `GET /api/reports/:publicId/og.png`, `GET /r/:publicId` (server-rendered HTML) |
| Router | `POST /api/router/recommend` |
| Intake | `POST /api/intake` |
| Leads | `POST /api/leads` |
| Admin (Bearer token) | `POST /api/admin/pricing`, `POST /api/admin/reports/:publicId/revoke`, `.../restore`, `.../expiry` |

Admin auth (`middleware/adminAuth.js`) fails closed with 503 when `ADMIN_API_TOKEN` is unset,
otherwise compares SHA-256 digests with `timingSafeEqual`; it is explicitly a stopgap until user
auth/RBAC exists. Public HTML `/r/:publicId` sets a strict CSP (`default-src 'none'`, inline styles
only, no scripts) on both success and unavailable pages.

## 4. Data flows

### 4.1 Manual workload → report

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express API
  participant E as Cost engine (pure)
  participant D as PostgreSQL
  B->>B: Edit workload lines (localStorage draft)
  B->>B: Client RHF validation
  B->>A: POST /api/reports (raw 9 fields, no prices)
  A->>A: Shared Zod schema (strict, max 20 lines)
  A->>D: Load active price catalogue + model tiers
  A->>E: analyzeWorkloads(lines, catalogue, options)
  E-->>A: baseline, optimized, levers, options, explanations
  A->>D: Transaction: reports + workload_lines + pricing/results snapshots
  A-->>B: 201 { publicId, privacy-safe report }
  B->>B: Local summary history + navigate /report/:publicId
```

The server never trusts client prices or totals. The stored report snapshots are returned unchanged on
read, so later price updates cannot mutate historical reports.

### 4.2 Plain-English intake → review → report

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express API
  participant G as Budget guard
  participant L as LLM provider
  participant R as Review screen
  B->>A: POST /api/intake { text } (trimmed 20–4000 chars)
  A->>A: IP limits (5/10 min, 20/day) + Zod
  A->>G: withBudgetLock(assertBudgetAvailable)
  G-->>A: spent < $5/day (else 503 fail closed)
  A->>L: chat/completions (temp 0, max_tokens 2000, JSON mode)
  L-->>A: content + usage
  A->>G: record usage (actual token counts; conservative estimate if omitted)
  A->>A: Strict Zod parse; one repair attempt if invalid/time remains
  A->>G: Before repair: re-check budget (recorded first attempt counted)
  A-->>B: { draft } only — no prices or savings
  B->>B: Store session draft; navigate /app/review
  R->>R: User edits missing/inferred fields; catalogue membership check
  R->>A: POST /api/reports { intakeSource: 'llm_confirmed', validated lines }
```

The LLM never controls a financial calculation: its output is a review draft with nullable unknown
fields; the user confirms validated nine-field lines, and the deterministic engine recomputes
everything server-side.

### 4.3 Deterministic cost engine (`server/src/services/cost/`)

Fixed sequential order per workload line, with marginal contributions computed from integer nano-USD
stage totals so `sum(levers) === baseline - optimized` exactly:

1. **Routing** — a documented task-type × quality heuristic moves a share of requests to the
   provider's small-tier model (lowest input price, then model ID). Ineligible if routing disabled,
   0% heuristic, no small tier, or already small.
2. **Downgrade** — the non-routed flagship remainder moves to the provider's mid tier (or small if no
   mid exists). Mid/small lines are not downgraded further.
3. **Caching** — documented lower cached-input rate applies only to the repeated-prefix share of
   **realtime** input tokens; batch-eligible traffic is excluded so caching never stacks on batch.
4. **Batch** — documented batch discount applies to the batch-eligible share of serving-model
   input+output cost at standard prices.
5. **Meterline** — configurable committed-capacity scenario (default 20%, 0 disables) applies to the
   residual optimized cost. Explicitly an assignment assumption, not a provider-wide discount.

Details: `analyzeLine` validates lines/options/catalogue pricing, guards safe integer ranges
(200B tokens/line, $1M/report), emits per-line eligibility reasons, assumptions, explanations, and an
informational full-switch alternative not included in totals. `buildRecommendation` aggregates
baseline/optimized/annual/percentage, ranks eligible options (top 3), and classifies honest
thresholds (high ≥ $1,000/mo; limited < $50/mo or < 10% of baseline). Engine version:
`cost-engine-2`.

### 4.4 Pricing intelligence and model router

- `pricingRepository` loads active `price_versions` joined with `model_tiers`, converts decimals, and
  maps provenance (`priceVersionId`, `dateChecked`, `effectiveDate`, `isVerified`, capabilities).
- `pricingService` adds freshness (`fresh` / `stale` / `unknown`; default 30-day window), summaries,
  history diffs, and validated transactional admin version recording (older versions deactivated,
  never deleted).
- `router/engine.js` is pure/deterministic: quality-tier policy, provider allow/exclude, hard
  capability/context/modality requirements (unknown → excluded, never guessed), monthly budget, and
  latency honesty (no measured latency metadata → no selection when a latency target is requested).
  Candidates are ranked by list-price monthly cost with deterministic tie-breakers.

### 4.5 Public report, sharing, and OG image

1. Public IDs are 16 random bytes base64url (22 chars, 128 bits entropy).
2. `getPublicReport` checks revocation/expiry first (410 unavailable) and returns an **allowlist**
   projection (`sanitizePublicReport`) rebuilt field by field. PII (email/company/role/spend/IP),
   prompts, notes, internal IDs, intake source, and pricing snapshot are never projected.
3. `/r/:publicId` renders complete HTML with escaped text, OG/Twitter metadata, dynamic
   `1200×630` PNG image URL, no scripts, and strict CSP. `/share/:publicId` is the interactive SPA view.
4. `/api/reports/:publicId/og.png` renders a cached PNG with Satori + resvg and bundled Inter fonts;
   renderer failures fall back to a text-free branded PNG. The cache key is public ID + pricing
   check date; revoked/expired reports are rejected before rendering.
5. Admin endpoints can revoke, restore, or set expiry; responses are 410 for revoked/expired links on
   API, HTML, and OG paths.

### 4.6 Lead capture and email

`POST /api/leads` validates email + optional company/role/spend band/report ID (strict, length caps),
resolves an optional report link without enumeration, upserts by `(email, reportId)` (merge existing
non-empty fields; composite unique index plus P2002 race fallback), then sends a best-effort Resend
notification using native `fetch` with an 8 s timeout. Email failures never fail lead capture; no
email/company appears in logs. Leads are stored separately from public report data.

## 5. Database design

PostgreSQL 14+ (Render managed PostgreSQL), Prisma 6.19.3 with the `@prisma/adapter-pg` driver
adapter and `pg`. Single `DATABASE_URL`; production/Render enables TLS via `sslmode=require` (local
development URLs without SSL parameters stay non-TLS). Six tables (see `server/prisma/schema.prisma`):

| Table | Key fields / constraints |
|---|---|
| `reports` | internal `BIGSERIAL id`, unique `public_id VARCHAR(32)`, intake source native PostgreSQL enum, USD DECIMAL(18,6) money (widened from 12,6), `savings_percentage DECIMAL(7,4)`, Meterline DECIMAL(5,2), JSONB pricing/results snapshots, `expires_at`, `revoked_at` TIMESTAMP(3), timestamps, `created_at` index |
| `workload_lines` | FK `report_id` ON DELETE CASCADE, sort order, 9 input fields, share DECIMAL(5,4), source, provenance columns, `report_id` index |
| `leads` | optional FK `report_id` ON DELETE SET NULL, email/company/role/spend band, source enum, unique `(email, report_id)` (app-level handling for NULL report), indexes |
| `llm_usage` | UTC `usage_date DATE`, provider/model, token counts, `estimated_cost_usd DECIMAL(12,6)`, endpoint, date index |
| `price_versions` | provider/model/display name, DECIMAL prices, batch discount, cache/batch flags, source URL, `date_checked`, `effective_date`, active/verified flags, unique `(provider, model_id, date_checked)`, active indexes |
| `model_tiers` | unique `(provider, model_id)`, display name, tier, nullable context window/capabilities/modalities/max output, quality notes, evidence URL, tier index |

Three additive migrations preserve existing data: `init`, `widen_report_money`,
`pricing_intelligence_and_router` (lifecycle columns, verification flag, capability metadata). Seed is
idempotent and only inserts public model metadata/pricing (17 models, 6 providers, 2026-12-16), never
demo reports/leads/usage.

## 6. Security and cost-control boundaries

- **Secrets:** server-only `.env` (git-ignored; `.env.example` committed with placeholders). No secret
  is imported into client code; client env only carries `VITE_API_BASE_URL`.
- **Validation:** shared strict Zod schemas at HTTP boundaries; engine validation for direct calls;
  strict LLM output schema; length caps (100 kB JSON, 4,000-char intake, 20 lines, model-specific
  input limits); parameterized Prisma queries only (PostgreSQL via pg driver adapter).
- **Rate limits (in-memory):** global 120/min; intake 5/10 min + 20/day; reports 20/min; leads
  5/hour; public reads 60/min.
- **LLM budget:** hard $5/day ceiling (env rejects > 5; service clamps any injected higher cap),
  UTC-day spend from `llm_usage`, pre-call check, serialized in-process check→call→record lock,
  re-check before repair, fail-closed on query/insert errors or unusable pricing config, conservative
  usage estimate when provider omits token counts. Single-instance guarantee; see limitations.
- **Privacy:** allowlist public projection, separate leads table, no IP persistence, no PII/bodies in
  logs, no third-party analytics, CSP/escaped server HTML, `noindex` public report metadata.
- **Admin:** fail-closed timing-safe bearer guard; narrow endpoints only.
- **Browser:** no provider credentials requested/stored, no CORS wildcard, no SQL injection surface,
  no server-side URL fetching from user input (no SSRF), no child-process execution.

## 7. Deployment topology (planned; not yet deployed)

```mermaid
flowchart LR
  V[Netlify static SPA<br/>client/dist] -->|VITE_API_URL| R[Render Node API<br/>PUBLIC_API_URL/PUBLIC_APP_URL]
  R --> M[(Render Managed PostgreSQL 14+)]
  R --> L[LLM API]
  R --> E[Resend]
  V -->|copy/share link| R
```

- Frontend: Netlify site `https://tokenpilot1.netlify.app` (root `netlify.toml`), build
  `npm run build -w client`, output `client/dist`, env
  `VITE_API_URL=https://llm-cost-optimizer-huig.onrender.com`; SPA redirect `/* -> /index.html`.
- Backend: Render Node web service (root repo), Build Command
  `npm ci && npm run db:generate && npm run db:deploy && npm run db:seed`, Start Command
  `npm run start -w server`, env from `server/.env.example` (single PostgreSQL `DATABASE_URL`,
  `NODE_ENV=production`, `CORS_ORIGIN=https://tokenpilot1.netlify.app`,
  `PUBLIC_API_URL=https://llm-cost-optimizer-huig.onrender.com`,
  `PUBLIC_APP_URL=https://tokenpilot1.netlify.app`, optional LLM/Resend/admin values). Health check
  `/api/health`; readiness `/api/health/ready`.
- PostgreSQL: Render managed PostgreSQL (UTF8). Migrations and seed run via
  `npm run db:deploy` / `npm run db:seed`; production/Render enables `sslmode=require` (pg adapter
  and Prisma CLI). Restrict network access to the API service.
- Share URLs point at `${PUBLIC_API_URL}/r/:publicId` (metadata/OG) and `${PUBLIC_APP_URL}/share/:publicId`
  (interactive). No deployment configs or live URLs exist in the repository yet.

## 8. Known limitations and deliberate scope boundaries

- Single-process in-memory rate limits and LLM budget lock. Multi-instance production must add a
  shared atomic store (e.g., PostgreSQL advisory/row lock or Redis reservation) or run a single instance;
  the $5 clamp and fail-closed checks remain in force.
- Provider pricing is a dated snapshot (2026-12-16), re-verified against official pages on
  2026-12-20; long-context uplifts, cache-write premiums/storage, off-peak discounts, regional
  surcharges, and batch+cache stacking are intentionally not modeled.
- Routing/downgrade eligibility are documented product heuristics, not measured quality/latency
  benchmarks. The router returns no selection when a latency target cannot be verified.
- Public report links are unguessable bearer links; expiry/revocation are provided, but there is no
  per-viewer authentication or passcode.
- No user accounts/tenancy, gateway, live usage ingestion, prompt lab, benchmarking, billing, or
  realized-savings measurement (documented in [TOKENPILOT_FUTURE_ROADMAP.md](./docs/TOKENPILOT_FUTURE_ROADMAP.md)).
- Admin endpoints use a static bearer token stopgap; no RBAC/audit log yet.
- `pricingRepository.listActiveWithPrevious` makes one previous-version query per active model
  (bounded limit 1..200); acceptable for 17 models, revisit at larger catalogue scale.
- Screenshots in `docs/screenshots/` are genuine local captures from 2026-12-20; no deployed-app
  screenshots or demo video exist yet.
