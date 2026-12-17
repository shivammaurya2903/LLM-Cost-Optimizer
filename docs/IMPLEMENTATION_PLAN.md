# TokenPilot — Implementation Plan

| Field | Value |
|---|---|
| Status | v1.1 — owner review completed; core MVP implemented and tested locally; deployment and Day-6 evidence pending |
| Source of truth | Master development prompt (sections 1–15), this plan, and `TECHNICAL_DECISIONS.md` |
| Working method | Audit → Plan → Review → Implement → Test → Audit → Deploy → Document (master prompt §14) |

> **Review gate:** per the master prompt, no major implementation starts until this plan and
> `TECHNICAL_DECISIONS.md` have been reviewed. Open decisions that need the owner are listed in
> §7 and are asked explicitly in the review conversation.

## Review decisions (2026-12-16)

| # | Decision | Owner answer |
|---|---|---|
| Q1 | Cadence | **Compressed sessions.** The owner knowingly accepts that git history may cover fewer than the assignment's five distinct calendar days. Dates in §4 are targets, not promises; GIT-2/ACC-21 will be recorded honestly. No dates are faked. |
| Q2 | LLM provider | **OpenAI** — OpenAI-compatible client with a cheap JSON-capable model; `OPENAI_API_KEY` stays server-side in `.env`. |
| Q3 | MySQL access | **Owner fills `server/.env`** from `.env.example` (dedicated MySQL user + `tokenpilot` / `tokenpilot_test` databases); secrets never appear in chat or the repo. Migration-dependent steps proceed once the env file exists. |

---

## 0. Phase 1 audit summary (2026-12-16)

Findings from auditing `E:\Projects\LLM Cost Optimizer`:

- **Repository is empty** — no documentation, no assignment file, no source code. The only directory is
  `.mimosa/` (tooling state, not project content). There is no existing implementation to preserve or
  overwrite, and no pre-existing documentation to reconcile.
- **No git repository yet.** `git init` is a Day 1 task.
- **Toolchain available:**
  - Node.js v22.23.4, npm 10.9.9, git 2.56.0
  - MySQL Server 8.4.9 installed, listening on `:3306` and `:33060` (root password not available to the agent)
  - MySQL Shell / Workbench installed
  - Google Chrome installed (needed later for real Lighthouse runs)
  - npm registry reachable (PONG 311 ms)
  - **No Docker** — MySQL is used directly, not via container
- **Consequences:** all documentation is created from scratch; all credentials (`DATABASE_URL`,
  LLM key, Resend key, deployment tokens) are owner-supplied and never committed.
- **Requirement source:** in the absence of separate assignment files, the master prompt itself is the
  complete assignment definition. Its requirements are mapped 1:1 in `REQUIREMENTS_CHECKLIST.md`.

---

## 1. Scope

### In scope (MVP, six days)

Six MVP features exactly as specified: Workload Input, Plain-English Intake, Deterministic Cost Engine,
Results Dashboard, Lead Capture, Shareable Privacy-Safe Reports — plus MySQL persistence, automated
tests, CI, deployment, required documentation, and genuine evidence collection on Day 6.

### Explicitly out of scope (and why)

| Out of scope | Reason |
|---|---|
| User accounts / authentication | Not required by the assignment; reports are anonymous capabilities via unguessable public IDs |
| Payments / subscription billing | Not required; Meterline CTA is a conversion link only |
| Connecting to customers' provider accounts / auto-migrating traffic | Prohibited by product rules (§3 of master prompt); we never ask for provider credentials |
| Real-time usage ingestion / provider webhooks | Analysis product, not a monitoring product; out of MVP scope |
| Multi-region, multi-instance rate-limit storage | In-memory limiters documented as single-instance; see ADR-014 |
| i18n, theming, dark-mode toggle | Nice-to-have; would dilute six-day focus |
| Admin console | Not required |

---

## 2. Architecture overview

### 2.1 Repository layout (npm workspaces monorepo)

```
LLM Cost Optimizer/                  # repo root (docs live here)
├─ client/                           # Vite + React 19 (JavaScript only), Tailwind CSS, Recharts
│  └─ src/
│     ├─ pages/                      # Landing, WorkloadInput, Intake, Review, Dashboard, PublicReportView
│     ├─ components/                 # layout, form rows, charts, ui primitives
│     ├─ hooks/                      # useLocalStorage, useApi
│     └─ lib/                        # api client, formatting, storage keys
├─ server/                           # Express 5 (JavaScript), Prisma, Zod
│  ├─ prisma/
│  │  ├─ schema.prisma
│  │  ├─ migrations/
│  │  └─ seed.js                     # documented model metadata + dated price snapshots
│  ├─ src/
│  │  ├─ app.js / index.js           # app wiring vs process start (supertest uses app.js)
│  │  ├─ config/env.js               # Zod-validated environment
│  │  ├─ routes/ controllers/        # thin HTTP layer
│  │  ├─ services/
│  │  │  ├─ cost/                    # deterministic engine (pure JS modules)
│  │  │  ├─ llm/                     # intake client, prompts, parse+validate
│  │  │  ├─ reportService.js leadService.js emailService.js budgetService.js ogService.js
│  │  ├─ repositories/               # Prisma access only
│  │  ├─ middleware/                 # validate, rate limits, errors, request id, CORS
│  │  └─ lib/                        # prisma client, logger, HttpError
│  └─ test/                          # unit/ + integration/
├─ shared/                           # Zod schemas, enums, constants (no DOM, no server deps)
├─ .github/workflows/ci.yml
└─ root docs (README, ARCHITECTURE, BUILD_LOG, … see §10)
```

**Why a monorepo:** one lockfile, one CI pipeline, and the Zod contract is defined once in `shared/`
and consumed by both the form (UX validation) and the server (authoritative validation).

### 2.2 Request flow

```
Browser (React)                      Express API                         MySQL
─────────────────                    ───────────                         ─────
Workload form  ──POST /api/reports──▶ validate (shared Zod)
                                      └▶ reportService
                                          ├─ pricingRepo.loadActiveCatalogue()
                                          ├─ costEngine.analyze(lines, catalogue)  ← pure, deterministic
                                          └─ prisma.$transaction: report + workload_lines
                                                                               ──▶ reports, workload_lines
                                      ◀── { publicId, results }
Plain-English text ─POST /api/intake─▶ rate limit → daily budget guard → LLM (server-side)
                                      └─ parse + Zod validate → review draft (no pricing math)
                                      ◀── draft with inferred flags / nulls (needs review)
Public /r/:publicId ──GET────────────▶ reportRepo.findByPublicId() → sanitisePublicReport()
                                      ◀── server-rendered HTML + OG/Twitter meta
                                      GET /api/reports/:publicId/og.png → satori + resvg → cached PNG
```

### 2.3 Cost engine (detailed in `COST_ENGINE.md` on Day 2, designed in ADR-005…009)

Pipeline, applied in this fixed order so no token/request portion receives two discounts:

1. **Routing** — a documented, task-type × quality-dependent share of requests moves to the provider's
   small model (heuristic matrix, clearly labelled as an assumption — see ADR-005).
2. **Downgrade** — the non-routed remainder moves to the provider's mid-tier model where quality allows.
3. **Caching** — repeated-prefix share of input tokens on **realtime-only** requests gets the provider's
   documented cached-input price (steady-state assumption; cache-write premium disclosed).
4. **Batch** — the batch-eligible share of requests (per serving model) gets the provider's documented
   batch multiplier on their input+output cost. Caching is **not** stacked on batch requests (conservative).
5. **Meterline discount** — 20% "committed-capacity" discount applied to the residual optimized cost.
   Explicitly an **assignment assumption**, not a real provider-wide discount (ADR-009).

Per-lever contribution = marginal delta at its pipeline step; contributions must sum to total savings
(enforced by test). Every displayed number is computed server-side; the client never sends prices.

### 2.4 Security & cost-control layers

Zod validation at the HTTP boundary → rate limits (`express-rate-limit`, in-memory) → request-size caps
→ server-only secrets (LLM/Resend/DB) → LLM timeout + strict JSON schema + repair attempt + manual
fallback → $5/day LLM budget enforced fail-closed via `llm_usage` → public-report allowlist sanitiser →
CORS allowlist → no IP persistence, no PII in logs.

---

## 3. Environment setup (owner-supplied, never committed)

`.env.example` files are committed; real values live only in `server/.env` / `client/.env` (git-ignored).

| Variable | Needed by | Notes |
|---|---|---|
| `DATABASE_URL` | Day 1 | `mysql://user:pass@127.0.0.1:3306/tokenpilot` — dedicated user recommended |
| `TEST_DATABASE_URL` | Day 2 (integration tests) | separate schema `tokenpilot_test` |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Day 3 | OpenAI-compatible endpoint; key never leaves server |
| `LLM_DAILY_BUDGET_USD` | Day 3 | default `5` |
| `RESEND_API_KEY`, `LEAD_NOTIFICATION_TO`, `EMAIL_FROM` | Day 5 | Resend test sender until a domain is verified |
| `CLIENT_ORIGINS` | Day 1 | CORS allowlist, e.g. `http://localhost:5173` |
| `VITE_API_BASE_URL` | Day 1 (client) | must point at the API, also in Vercel project settings |
| Deploy tokens / dashboard access | Day 5 | Vercel + Render-or-equivalent + managed MySQL |

Checklist for owner before Day 1 DB work: create database + dedicated MySQL user, copy `.env.example`
to `.env`, fill `DATABASE_URL`, verify with `npx prisma migrate dev`.

---

## 4. Six-day plan

Dates below were drafted for a daily cadence starting 2026-12-16; the owner chose compressed sessions
(review decision Q1), so they are targets only. The assignment requires real commits on at least five
distinct calendar days — that requirement is tracked honestly in `REQUIREMENTS_CHECKLIST.md` (GIT-2,
ACC-21) and dates are never faked.

Each day ends with a **day-close gate**: `npm run lint`, `npm run typecheck`, `npm test` all green,
`BUILD_LOG.md` entry written with real commands/results, single or few Conventional Commits.

### Day 1 — 2026-12-16 · Foundation, data layer, landing + workload form

| ID | Task | Acceptance |
|---|---|---|
| T1.1 | `git init`, root workspaces (`client`, `server`, `shared`), `.gitignore`, README skeleton, env examples, ESLint flat config, `tsconfig.json` (checkJs), Vitest configs, npm scripts | `npm run lint` + `npm run typecheck` pass on the skeleton |
| T1.2 | `shared/`: enums (providers, task types, quality requirements, spend bands), Zod workload-line & report schemas, share bounds | unit tests for schema accept/reject |
| T1.3 | Prisma schema for all six tables (InnoDB, FKs, indexes, DECIMAL), initial migration `init` | migration applies to local MySQL; `prisma studio` shows tables |
| T1.4 | Pricing research: official pages for OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek + one hosted open-weight provider (e.g. Llama on Together). Record model id, unit, source URL, date checked. Seed `price_versions` + `model_tiers` | `PRICING_SOURCES.md` filled with real URLs/dates; seed idempotent |
| T1.5 | Express app skeleton: `/api/health`, config validation, error handler, CORS, request-id, 404; client router + Tailwind theme + layout | `GET /api/health` 200; client shell renders landing |
| T1.6 | Landing page (problem → product → CTA) per `LANDING_COPY.md` | responsive, accessible |
| T1.7 | Workload input form: dynamic lines, all nine fields, help text, validation, add/remove, localStorage restore, mobile layout | RTL tests: add/remove rows, invalid share rejected, reload restores draft |
| T1.8 | Create placeholder skeletons for every required root doc with clearly labelled placeholders | no fabricated content |
| T1.9 | Day-close: gates + `BUILD_LOG.md` + commit `feat: scaffold monorepo, database schema, landing page and workload form` | all checks green |

### Day 2 — 2026-12-17 · Deterministic cost engine + reports API

| ID | Task | Acceptance |
|---|---|---|
| T2.1 | `money.js`: internal nano-USD integer math, formatting, guards | rounding tests |
| T2.2 | Catalogue policy: model alternatives, routing-eligibility matrix, provider capability flags (cache/batch) sourced from research | documented in `COST_ENGINE.md` draft + unit tests |
| T2.3 | `baseline.js`: input/output/total monthly cost per line and aggregate, multi-line, zero usage | unit tests incl. zero usage |
| T2.4 | `pipeline.js`: routing → downgrade → caching → batch → Meterline, marginal contribution accounting | sequential/no-double-count tests |
| T2.5 | `recommend.js`: per-lever ranking (top three eligible), eligibility reasons, per-line explanations, honest-threshold copy data | explanation unit tests |
| T2.6 | Cost-engine test suite (≥5 required, plan ~12): baseline, multiple workloads, zero usage, alternatives, caching eligibility, batch eligibility, sequential optimization, no double counting, Meterline on residual, rounding determinism | `npm run test -w server` green |
| T2.7 | `GET /api/pricing` + `GET /api/models`: active catalogue with sources/dates | supertest tests |
| T2.8 | Reports API: `POST /api/reports` (recompute server-side, transactional persist, snapshot stored), `GET /api/reports/:publicId` via sanitiser | integration tests (DB-gated) |
| T2.9 | API input-validation tests (bad enums, negative numbers, share > 1, too many lines, oversized payload) | 400/422 consistent error envelope |
| T2.10 | Day-close + commit `feat: implement deterministic cost engine and reports API` | gates green |

### Day 3 — 2026-12-18 · Plain-English intake with safety rails

| ID | Task | Acceptance |
|---|---|---|
| T3.1 | Prompts (system + user) as code, mirrored verbatim in `PROMPTS.md` with doc-consistency test | test compares prompt module text to `PROMPTS.md` |
| T3.2 | LLM client: OpenAI-compatible fetch, 20 s timeout (AbortSignal), max output tokens, temperature 0, no key in logs | timeout test with mocked fetch |
| T3.3 | Parse + strict Zod intake schema: per-field `inferred`/`confidence`, nullable unknowns, follow-up questions; one repair retry with validation errors, then manual fallback 422 | fixture tests: invalid JSON, wrong types/enums, null unknowns never invented |
| T3.4 | `budgetService` + `llm_usage` repository: pre-call spend check, post-call usage insert, fail-closed if DB unavailable | unit tests for cap boundary ($4.99 pass / $5.00 reject) |
| T3.5 | `POST /api/intake` route with rate limits + 4 000-char cap + error codes (`LLM_TIMEOUT`, `LLM_INVALID_RESPONSE`, `BUDGET_EXHAUSTED`) | supertest validation tests |
| T3.6 | LLM validation test suite (≥2 required, plan ~7) incl. schema fixtures, invalid JSON, timeout fallback, budget rejection | green |
| T3.7 | Intake UI: textarea, length counter, loading state, extracted-values review table with inferred badges, editable, "Use these values" requires confirmation | RTL tests |
| T3.8 | Manual-entry fallback path from intake (always visible), review → calculate handoff | flow works with API disabled |
| T3.9 | Day-close + commit `feat: add plain english workload intake with cost controls` | gates green |

### Day 4 — 2026-12-19 · Results dashboard + public reports

| ID | Task | Acceptance |
|---|---|---|
| T4.1 | Dashboard: current/optimized/savings monthly + annual + %, per-workload explanation cards | RTL render tests |
| T4.2 | Recharts: baseline-vs-optimized bar + lever-contribution stacked chart, lazy-loaded route chunk | build shows split chunk |
| T4.3 | Recommendation copy: why each lever applies/doesn't; top-three options; honest low-savings branch (< $50 or < 10% → limited-opportunity explanation + alerts CTA); > $1 000 → Meterline CTA | copy + logic tests |
| T4.4 | CTA + lead capture entry points wired to `/api/leads` (feature complete with T5.1/T5.2) | UI flow |
| T4.5 | Public report: server-rendered `/r/:publicId` page (numbers, lever table, CTA), dynamic OG/Twitter meta, Vercel rewrite `/r/*` → API | crawler meta verified with curl |
| T4.6 | OG image endpoint `GET /api/reports/:publicId/og.png` (satori + resvg, bundled OFL font, LRU cache, static fallback) | PNG 1200×630 generated; failure falls back |
| T4.7 | Privacy test: sanitiser never emits email/company/IP/internal ids/prompts/notes; shared snapshot contains no PII columns | unit test with planted PII fixture |
| T4.8 | `API.md`, `DATABASE.md`, `COST_ENGINE.md` written from the real implementation | consistent with code |
| T4.9 | Day-close + commit `feat: add results dashboard and privacy-safe public reports` | gates green |

### Day 5 — 2026-12-20 · Leads, email, CI, deployment

| ID | Task | Acceptance |
|---|---|---|
| T5.1 | `POST /api/leads` (email validation, optional company/role/spend band/report link, app-level dedupe on email+report, rate limit) | supertest + integration tests |
| T5.2 | Resend integration: team notification (skipped-with-log when unset in dev); secrets server-side only | mocked-send test |
| T5.3 | DB-backed integration tests in CI (MySQL service container) + full-suite run | CI green on real MySQL |
| T5.4 | `.github/workflows/ci.yml`: install → prisma generate → migrate deploy (service DB) → lint → typecheck → tests → client build | all jobs green |
| T5.5 | Provision production MySQL, run migrations + seed | prod DB reachable from service |
| T5.6 | Deploy backend (Render or equivalent), env vars, health check | `GET /api/health` 200 from public URL |
| T5.7 | Deploy frontend to Vercel (`VITE_API_BASE_URL`, rewrites, CORS allowlist) | public URL loads, API calls succeed |
| T5.8 | Production smoke test: manual report → dashboard → share → lead | real evidence captured (no secrets) |
| T5.9 | Day-close + commit `feat: add lead capture, email notifications, CI and deployment` | gates green |

### Day 6 — 2026-12-21 · Hardening, evidence, documentation

| ID | Task | Acceptance |
|---|---|---|
| T6.1 | Responsive review (320–1440 px) + accessibility pass: labels, focus, contrast, keyboard, aria-live errors | manual checklist recorded in `TESTS.md` |
| T6.2 | Lighthouse (real runs, local prod build + deployed) Performance ≥85, Accessibility ≥90, Best Practices ≥90; fix findings | actual scores recorded with dates/screenshots |
| T6.3 | Bug fixes from smoke tests; final full test run | suite green |
| T6.4 | Three genuine customer interviews (owner-run) + `CUSTOMER_CONVERSATIONS.md` filled with real notes | external; never fabricated |
| T6.5 | Screenshots + demo video captured from the deployed app | stored/linked, real |
| T6.6 | Finish `RETRO.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `TESTS.md`, `README.md`, tick checklist | docs consistent with implementation |
| T6.7 | Final audit: walk `REQUIREMENTS_CHECKLIST.md` line by line; unresolved items listed with reason | truthful final status |
| T6.8 | Submission + commit `docs: final documentation and evidence` | gates green |

---

## 5. Definition of done (final acceptance)

All six features demonstrably work on the deployed app; multiple workload lines; manual + LLM intake
with inferred-field review and manual fallback; deterministic, double-count-free engine with documented
pricing; dashboard recommendations + honest messaging; lead capture + Resend; privacy-safe shareable
reports with dynamic OG; MySQL persistence; all automated tests passing **when actually executed**;
CI running lint + type-check + tests; deployed; real Lighthouse numbers; all required docs; three real
interviews; screenshots + demo video; genuine multi-day git history.

---

## 6. Risk register

| ID | Risk | L | I | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | Pricing pages change/region variants; research errors | M | H | Snapshot every price with URL + date checked; versioned `price_versions`; reports store pricing snapshot; `PRICING_SOURCES.md` auditable | Agent |
| R2 | LLM returns invalid/incomplete JSON | H | M | Strict Zod, one repair retry, manual fallback, review gate before calculation | Agent |
| R3 | LLM spend exceeds cap via retries/abuse | M | H | Rate limits + pre-call budget check + `llm_usage` accounting + fail-closed | Agent |
| R4 | Local MySQL credentials unavailable | M | M | Owner creates `.env`; code/tests other than DB integration proceed meanwhile | Owner |
| R5 | Caching/batch stacking mis-modeled (double counting) | M | H | Fixed documented pipeline, disjoint portions, contribution-sum test | Agent |
| R6 | Meterline 20% mistaken for real discount | M | H | Label in UI, API flag, COST_ENGINE.md, README; not used in headline claims | Agent |
| R7 | Public report leaks PII | M | H | Allowlist sanitiser + planted-PII test + separate leads table + no IP storage | Agent |
| R8 | Deployment platform lacks native MySQL (Render) | M | M | Use Railway (Node + MySQL) or Render + external managed MySQL; decide Day 5 with owner accounts | Owner+Agent |
| R9 | Resend test sender limitations | M | L | onboarding@resend.dev in dev/test mode; verify domain if real outbound needed | Owner |
| R10 | Five-calendar-day commit rule vs schedule | H | H | Real daily sessions per §4; never fake dates; if compressed, report the shortfall honestly | Owner+Agent |
| R11 | Lighthouse targets missed on first run | M | L | Lazy routes, small deps, image/font discipline; fix Day 6 | Agent |
| R12 | `tsc` checkJs noise slows CI | M | L | `strict:false`, curated JSDoc on core modules, skipLibCheck; gate remains meaningful for types where declared | Agent |
| R13 | OG native dependency (resvg) fails on host | L | M | Prebuilt binary check; static og fallback documented | Agent |
| R14 | Interviews/demo can't be fabricated | H | H | External owner tasks; placeholder stays until real evidence exists | Owner |

---

## 7. Requirement gaps, ambiguities, and proposed resolutions

| ID | Gap / ambiguity in the brief | Proposed resolution (owner may veto) |
|---|---|---|
| RG-1 | "Intelligent routing" has no input field in Feature A's nine required fields | Derive routing-eligibility share from `task_type` × `quality_requirement` via a published heuristic matrix; label as assumption (ADR-005) |
| RG-2 | Caching write premiums / TTLs (Anthropic-style) vs read discounts | Model steady-state cache **reads** only; disclose that write premium and TTL misses are not modeled (ADR-007) |
| RG-3 | Batch + caching stacking rules differ by provider | Conservative disjoint model: cache discount applies to realtime traffic only; batch requests get batch multiplier only (ADR-008) |
| RG-4 | "Meterline 20% discount" is fictional as a provider-wide discount | Label as assignment assumption everywhere (UI, API, docs) (ADR-009) |
| RG-5 | Render has no native MySQL | Prefer Railway for backend+MySQL, or Render + managed MySQL; owner supplies accounts (R8) |
| RG-6 | Dynamic OG needs server-rendered HTML; SPA can't deliver reliable crawler meta | Public report page is server-rendered at `/r/:publicId` on the API origin (Express); a Vercel rewrite to the frontend domain is optional and not configured yet (ADR-013) |
| RG-7 | LLM provider not specified | OpenAI-compatible client with env-configured base URL/model; provider choice is review question Q2 |
| RG-8 | Five distinct commit days vs available calendar | Real daily sessions Dec 16–21; schedule is review question Q1 |
| RG-9 | Lighthouse / interviews / demo evidence | Only real measured results; placeholders until executed; interviews are owner-run |
| RG-10 | Type-check requirement with JavaScript-only stack | `tsc --noEmit` with `allowJs`+`checkJs` in CI; no TS source files (ADR-018) |
| RG-11 | Report numbers could drift if prices change after sharing | Computed results and pricing snapshot persisted at creation; GET returns the stored snapshot (ADR-004) |
| RG-12 | Public report content boundaries | Explicit forbidden list enforced by allowlist; structured workload lines (no free text, no PII) may be shown for utility (ADR-012) |

---

## 8. External dependencies (owner)

1. MySQL credentials → `server/.env` (Day 1).
2. LLM API key + endpoint/model (Day 3).
3. Resend API key + notification inbox (Day 5).
4. Vercel + backend host + managed MySQL accounts (Day 5).
5. Three genuine customer interviews; screenshots; demo video (Day 6).
6. Review of this plan and the three open decisions (now).

---

## 9. Progress tracker

| Day | Date | Status | Head commit | Notes / evidence |
|---|---|---|---|---|
| 1 | 2026-12-16 | Implemented; DB migrate/seed pending owner `.env` | `36069c7` | Scaffold, data layer, landing page, workload form and docs delivered; 35 tests green; lint/typecheck/build clean. Evidence below. |
| 2 | 2026-12-17 (target) | Implemented (compressed cadence) | `6089ffc` | Cost engine (32 tests), pricing + report APIs, transactional persistence, privacy sanitizer. |
| 3 | 2026-12-18 (target) | Implemented (compressed cadence) | `dcc17bc` | LLM intake (33 tests), prompt mirror, budget guard, intake/review UI (11 tests). |
| 4 | 2026-12-19 (target) | Implemented (compressed cadence) | `134af7d` | Dashboard + Recharts, public report page, dynamic OG (7 tests), lead UI. |
| 5 | 2026-12-20 (target) | Partially implemented | `134af7d` | Leads + Resend done; CI workflow added but never executed; DB integration tests gated; deployment pending. |
| 6 | 2026-12-21 (target) | Not started | — | Lighthouse/a11y, deployment smoke tests, interviews, screenshots/demo, final docs. |

**Day 1 evidence (2026-12-16, commit `36069c7`; plan/checklist/ADR docs in `33aa8fe`):**

- Delivered: npm workspaces (React 19/Vite 8/Tailwind 4 client, Express 5 server, shared Zod),
  ESLint 9 flat config, `tsc` checkJs typecheck, Prisma 6.19.3 schema for the six tables plus initial
  migration SQL generated offline, seed/catalogue covering six providers and 17 models with
  2026-12-16 official pricing research, Express shell (`/api/health`, error envelope, CORS allowlist,
  global rate limit, 100 kb JSON cap), landing page and workload form (dynamic lines, validation,
  localStorage draft, catalogue loading), and the required docs set.
- Tests: 35 passed — shared 16, server 12 (3 API shell, 5 catalogue invariants, 4 migration SQL),
  client 7. `npm run lint` clean; `npm run typecheck` clean; `npm run build` succeeded (134 modules;
  JS 391.00 kB / gzip 119.39 kB; CSS 27.31 kB / gzip 5.86 kB).
- Not done: `prisma migrate`/seed execution (no `server/.env` yet), cost engine, report API, LLM
  intake, dashboard/public reports/OG, leads/Resend, deployment, Lighthouse, interviews,
  screenshots/video.

**Day 2–5 evidence (2026-12-16, compressed; commits `6089ffc`, `dcc17bc`, `134af7d`):**

- Cost engine: 8 pure modules, 32 tests; exact nano-USD no-double-count invariant; documented routing
  matrix; Meterline labeled assumption.
- LLM intake: OpenAI-compatible client, strict schema + one repair, 20 s timeout, prompts mirrored in
  `PROMPTS.md` with a test, fail-closed $5/day budget backed by `llm_usage`; 33 tests.
- Server APIs: `/api/pricing`, `/api/reports` (create/read), `/api/intake`, `/api/leads`,
  `/api/reports/:id/og.png`, `/r/:publicId`; allowlist privacy projection; server-rendered meta page.
- Client: intake/review flow (11 tests), dashboard + Recharts lazy chunk (5 tests), lead form, share
  card; unused agent-generated UI kit and 10 unused dependencies removed.
- Full suite: 156 passed (shared 16, server 117, client 23); 3 DB integration tests skipped locally;
  lint/typecheck clean; build succeeds with split main/dashboard chunks and bundled fonts.
- Not done: migrations/seed applied locally, DB integration run, CI execution on GitHub, deployment,
  Lighthouse, interviews, screenshots/video; full security scan incomplete.

> Target dates in §4 are not commit promises under the compressed cadence (review decision Q1); this
> tracker records only work that has actually been verified.

---

## 10. Required root documentation (created/maintained)

`README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md`, `RETRO.md`, `TESTS.md`, `PRICING_SOURCES.md`,
`MODEL_TIERS.md`, `PROMPTS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md`,
`LANDING_COPY.md`, `METRICS.md`, `IMPLEMENTATION_PLAN.md`, `REQUIREMENTS_CHECKLIST.md`,
`TECHNICAL_DECISIONS.md`, `API.md`, `DATABASE.md`, `COST_ENGINE.md`.
Placeholders are clearly labelled; nothing is marked complete without real evidence.
