# Build Log

Status: **honest retrospective log reconstructed from Git history and executed verification only.**
The project ran on a compressed cadence approved by the owner on 2026-12-16: actual work and commits
span **four distinct calendar days (2026-12-16, 2026-12-17, 2026-12-19, 2026-12-20)**, not the
assignment's five distinct commit days or six distinct build days. No dates, commits, or results were
invented. The six entries below are six real work sessions/streams aligned to commits on those four
days; the calendar-day shortfall is a documented submission risk, not hidden here.

## Git-history alignment (verified 2026-12-20)

| Commit | Timestamp (+0530) | Subject | Calendar day |
|---|---|---|---|
| `33aa8fe` | 2026-12-16 14:56:47 | `docs: add implementation plan, requirements checklist and technical decisions` | 2026-12-16 |
| `36069c7` | 2026-12-16 15:53:01 | `feat: scaffold TokenPilot with workload input, pricing catalogue and API foundation` | 2026-12-16 |
| `4fdf65c` | 2026-12-16 16:57:05 | `Add integration and unit tests for reports, leads, and LLM services` | 2026-12-16 |
| `dcc17bc` | 2026-12-16 16:57:05 | `feat: add plain-english intake, results dashboard and report APIs` | 2026-12-16 |
| `6089ffc` | 2026-12-16 17:46:16 | `feat: implement deterministic cost engine, OG images and report/privacy APIs` | 2026-12-16 |
| `134af7d` | 2026-12-16 17:46:16 | `feat: add intake review flow, results dashboard and lead capture UI` | 2026-12-16 |
| `d87936d` | 2026-12-16 17:59:30 | `docs: record implementation evidence, API contracts and cost engine design` | 2026-12-16 |
| `95d126e` | 2026-12-16 18:11:55 | `feat: add formatting helpers, document title hook, preferences management, and report history functionality` | 2026-12-16 |
| `a8ba6d2` | 2026-12-17 15:18:53 | `Merge branch 'main' of https://github.com/shivammaurya2903/LLM-Cost-Optimizer` | 2026-12-17 |
| `1c5900a` | 2026-12-17 15:26:21 | `feat: add ReportsPage, ReviewPage, and SettingsPage components with corresponding tests and functionality` | 2026-12-17 |
| `668a5a4` | 2026-12-17 15:29:12 | `Add retrospective and technical decisions documentation; implement tests and unit economics framework` | 2026-12-17 |
| `e6d415a` | 2026-12-17 15:55:17 | `refactor: migrate LeadForm to report directory and update DashboardPage to use new structure` | 2026-12-17 |
| `c4afe4c` | 2026-12-17 16:15:12 | `refactor: update API_BASE handling and improve local development setup` | 2026-12-17 |
| `162be92` | 2026-12-19 12:37:32 | `feat: enhance cost reporting and budget management with new ceilings and database URL handling` | 2026-12-19 |
| `6c829bd` | 2026-12-20 11:49:40 | `Remove outdated documentation files: RETRO.md, TECHNICAL_DECISIONS.md, TESTS.md, and UNIT_ECONOMICS.md...` | 2026-12-20 |
| `621590a` | 2026-12-20 11:50:33 | `Add unit tests for pricing repository, service, and public report lifecycle` | 2026-12-20 |

Note: `6c829bd` deleted 18 docs from Git and `621590a` added `docs` to `.gitignore`; the audit session
restored the files locally, removed the ignore rule, and recreated/completed all required root docs.
These repairs are in the working tree only and require owner approval to commit/push.

---

## Entry 1 — 2026-12-16: Plan, contracts, scaffold, pricing research, landing/workload UI

**Commits:** `33aa8fe`, `36069c7`

**Work completed**
- Owner review of cadence/provider/DB decisions (compressed sessions accepted knowingly; OpenAI-compatible
  intake; owner-supplied MySQL `.env`).
- npm workspaces (`client`, `server`, `shared`), ESLint 9 flat config, `tsconfig` with `checkJs`,
  Vite 8 + React 19 + Tailwind 4, Vitest configurations.
- Shared enums + Zod schemas; Express 5 shell (request ID, structured logging, CORS allowlist, JSON
  cap, global rate limit, error envelope, `/api/health`); Prisma 6.19.3 schema for six tables and
  initial migration; catalogue seed structure.
- Official pricing research for OpenAI, Anthropic, Google, Mistral, DeepSeek, Together (17 models,
  prices checked 2026-12-16); landing page; workload form with dynamic lines, validation, localStorage
  draft, catalogue loading.

**Problems / decisions**
- JavaScript-only stack required type safety: chose JSDoc + `tsc --noEmit` check mode.
- Kept one lockfile/workspace and a framework-agnostic shared contract.

**Verification**
- `npm install` completed; shared tests 16 passed; server tests 12 passed; client tests 7 passed
  (35 total at that point); lint/typecheck clean; initial production build succeeded (JS 391.00 kB /
  gzip 119.39 kB; CSS 27.31 kB). Migrations/seed not yet applied (`.env` pending at that point).

---

## Entry 2 — 2026-12-16: Core MVP build (parallel workstreams, compressed day)

**Commits:** `4fdf65c`, `dcc17bc`, `6089ffc`, `134af7d`, `d87936d`, `95d126e` (some pairs share the
same timestamp because parallel subagents produced independent modules).

**Work completed**
- Deterministic cost engine (`server/src/services/cost/`): nano-USD helpers, routing matrix, catalogue
  queries, baseline, fixed pipeline routing → downgrade → caching → batch → Meterline, aggregation,
  recommendations/thresholds/explanations, error type.
- Report/privacy layer: pricing endpoint, report creation with server-side recomputation +
  transaction, allowlist public projection, server-rendered `/r/:publicId`, dynamic 1200×630 OG PNG
  (Satori + resvg + bundled Inter), lead capture with dedupe + Resend REST client.
- LLM intake (`server/src/services/llm/` + budget service): strict schema, one repair, 20 s timeout,
  fail-closed $5/day guard backed by `llm_usage`, route/controller error mapping; intake/review UI,
  results dashboard with Recharts, share/lead UI, report history/preferences helpers.
- CI workflow drafted (MySQL 8.4 service, generate/migrate/seed/lint/typecheck/test/build).

**Problems / fixes**
- Default-import bug and duplicate alert query in client tests were fixed, not skipped.
- Unused scaffold UI kit/dependencies removed to keep the bundle honest.
- Express handler/JSDoc typing issues corrected for `tsc`.
- Later noted in Git history: some commit subjects from early parallel work are not Conventional
  Commits (`Add ...`). History was not rewritten.

**Verification (as recorded at that time)**
- `npm test`: shared 16, server 117 passed + 3 DB-gated skipped, client 23 → **156 passed, 3 skipped**.
- Lint/typecheck clean; build succeeded with lazy dashboard chunk; OG smoke rendered 1200×630 PNG.
- DB migrations/integration tests still gated on owner `.env`; CI not run on GitHub; no deployment.

---

## Entry 3 — 2026-12-17: Workspace pages, UI integration, lead-form migration, docs/tests framework

**Commits:** `a8ba6d2` (merge), `1c5900a`, `668a5a4`, `e6d415a`, `c4afe4c`

**Work completed**
- Added ReportsPage, ReviewPage, SettingsPage and tests; migrated `LeadForm` to the report component
  with a legacy re-export shim; improved `API_BASE`/local development proxy handling.
- Added retrospective/technical-decisions/unit-economics draft framework and related tests.
- Merged remote work after a concurrent session pushed to `main`.

**Problems / decisions**
- A concurrent process had pushed/merged changes; merged non-destructively and preserved both sets
  of work.
- Documentation added at that time was moved into `docs/` in `668a5a4`; this later contributed to the
  missing-root-docs issue caught in the final audit.

**Verification**
- Recorded test/build/lint status from the session; subsequent audit found typecheck drift introduced
  by later edits (fixed 2026-12-20).

---

## Entry 4 — 2026-12-19: Cost/report ceilings, budget/DB URL hardening

**Commit:** `162be92`

**Work completed**
- Added nano-USD safe ceilings (per-line token ceiling, per-report $1M ceiling) and widened report
  money columns (migration `20261217130000_widen_report_money`), public report privacy/OG path
  refinements, budget/LLM usage hardening, and `DB_*` → `DATABASE_URL` derivation wrapper shared by
  app and Prisma CLI.
- Expanded tests for cost engine options/ceilings and LLM/budget behavior.

**Problems / fixes**
- Local `.env` stored DB parts rather than a full URL; Prisma CLI only reads `DATABASE_URL` — solved
  with `server/src/lib/databaseUrl.js` + `server/scripts/run-prisma.js` without logging credentials.

**Verification**
- Lint/typecheck/tests/build run in later session; baseline before the 2026-12-20 upgrade audit was
  server 122 passed + 3 skipped, client 21 passed, typecheck failing with 7 errors (subsequently fixed).

---

## Entry 5 — 2026-12-20: Pricing intelligence, router, lifecycle, docs cleanup, unit tests

**Commits:** `6c829bd`, `621590a` (plus substantial uncommitted work from the upgrade session that
became part of the working tree audited here)

**Work completed**
- Pricing intelligence: freshness/verified flags, per-model price version IDs, history/change-diff
  endpoints, validated transactional admin price updates, pricing UI history dialog.
- Model router engine/API/UI; report expiry/revocation admin endpoints + 410 handling; security
  headers/CORS/admin auth; readiness endpoint; `/api/v1` alias; configurable Meterline/lever options
  and UI; native-nano cost-engine-2 contract.
- Added pricing/router/lifecycle/upgrade tests; prepared `tokenpilot_test` schema and ran integration
  tests locally; local smoke verified report create/revoke/restore/expiry with cleanup.
- `6c829bd` deleted 18 docs from Git (later recreated/completed in working tree); `621590a` added
  `docs` to `.gitignore` and added more tests.

**Problems found**
- Config drift, stale docs, missing price provenance/lifecycle, bundle size growth, DB-gated tests,
  and CI never executed on GitHub.
- Audit discovered `docs` was ignored/untracked; root required docs were absent.

**Verification (before final audit repairs)**
- Standard `npm test`: **256 passed, 5 skipped** (shared 24, server 205, client 27); dedicated
  integration run: **5 passed**; combined 261 passed. Lint/typecheck clean; build succeeded with Vite
  >500 kB chunk warning (main 703.03 kB / gzip 213.26 kB).

---

## Entry 6 — 2026-12-20: Submission audit, targeted repairs, real-browser/Lighthouse verification, docs preparation

**Commits:** none (owner approval required before commit/push; working tree only).

**Audit**
- Inspected full repository, git history, docs, client/server code, Prisma schema/migrations, CI,
  tests, security boundaries and deployment readiness.
- Verified all 17 prices/model names against the six official pricing pages on 2026-12-20 (matched).
- Ran baseline gates: lint/typecheck clean; standard tests 256 passed + 5 skipped; integration 5
  passed; build succeeded with chunk warning.

**Repairs implemented**
- Restored documentation tracking: removed `docs` from `.gitignore`; recreated/completed all 12
  missing root-level required documents plus audit artifacts.
- Corrected public report/highlight copy to reflect custom/disabled Meterline scenarios
  (`publicReportPage.js`, `ReportSections.jsx`, layout/landing copy).
- Added canonical share URL helper so copied public links use the server-rendered `/r/:publicId`
  (real OG/Twitter metadata), keeping `/share/:publicId` as an interactive secondary view.
- Fixed draft autosave flush on unmount/pagehide/beforeunload; added test + real Chrome/DevTools
  reload check.
- Hardened LLM budget: env rejects daily budget > $5, service clamps higher injected caps and fails
  closed on unusable token pricing, and omitted provider usage is conservatively estimated/recorded
  instead of zero (with tests).
- Narrowed Vite proxy `/r` → `/r/` (direct `/report/...` had returned API 404 JSON), added preview
  proxy; verified SPA report route, `/r/:publicId`, and API through preview.
- Darkened low-contrast colour tokens to WCAG AA; fixed heading order; added favicon; aligned lead
  email max length with server; added admin pricing capability-consistency validation.
- Performance: route-level lazy loading for secondary workspace pages, shared enums subpath to avoid
  loading Zod on the manual form, native styled selects on the manual form, kept landing + New
  Analysis in initial bundle. Main JS reduced 703 kB → 461.19 kB (gzip 213 kB → 146.86 kB); no chunk
  warning. Landing and New Analysis both scored **96/100/100** locally on Lighthouse 13.9.1 mobile.

**Problems found / documented**
- Git history has only four distinct commit dates (needs five) and some non-conventional subjects;
  history is not rewritten.
- No deployment/live URL/live Lighthouse; CI never executed on GitHub; three customer interviews not
  conducted; Resend unconfigured and live LLM call not exercised in this audit.
- Docs/repairs remain uncommitted pending owner approval; `server/.env` is ignored and untracked.

**Verification (final, executed 2026-12-20)**
- `npm run lint`: clean (exit 0). `npm run typecheck`: clean (exit 0).
- Standard `npm test`: **260 passed, 5 DB-gated skipped** (shared 24, server 207 passed + 5 skipped,
  client 29 passed across 11 files).
- Dedicated integration run against `tokenpilot_test`: **5 passed** (combined **265 passed**, 0 failed).
- `npm run build`: success; main JS 461.19 kB (gzip 146.86 kB), `useReport` chunk 466.64 kB (gzip
  131.56 kB), CSS 44.71 kB (gzip 9.23 kB); no >500 kB warning.
- Real headless Chrome check: typed five values, reloaded immediately before debounce, verified all
  five values and model selection restored (`docs/evidence/draft-reload-check.txt`).
- Local Lighthouse mobile (13.9.1, prod preview): landing 96 Performance / 100 Accessibility / 100
  Best Practices; `/app/new` 96 / 100 / 100 (`docs/evidence/lighthouse-*.json`).
- Local MySQL verification: migrations up to date on `tokenpilot_test`; integration tests passed;
  created a local report for screenshots then deleted that verification row (1 row).

**Not done / blocked**
- Commit + push (owner approval), GitHub Actions execution, production deployment and live URL,
  live Lighthouse on deployed URL, Resend configuration/live email, live LLM provider call, three
  genuine customer interviews, demo video, deployed screenshots. See
  [SUBMISSION_READINESS.md](./docs/SUBMISSION_READINESS.md).
