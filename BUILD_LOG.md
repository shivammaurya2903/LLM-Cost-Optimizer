# Build Log

Append-only. Every entry records what was actually run and observed. No entry is written before the
work happens; no results are invented.

---

## 2026-12-16 — Foundation day (planned Day 1; compressed cadence)

**Objective:** audit, plan, scaffold the monorepo, define contracts, create the MySQL schema and
migration, research official pricing, build the landing page and workload form, and pass the quality
gates.

**Created/modified (summary):**
- Planning: `IMPLEMENTATION_PLAN.md`, `REQUIREMENTS_CHECKLIST.md`, `TECHNICAL_DECISIONS.md` (reviewed;
  owner chose compressed sessions, OpenAI intake, owner-managed `.env`).
- Workspace: npm workspaces `client`, `server`, `shared`; ESLint 9 flat config; `tsconfig.json` with
  `checkJs`; Vite + Tailwind 4 + React 19.
- Shared: enums and Zod schemas (workload, report, intake, lead) + 16 tests.
- Server: Express 5 shell (request id, structured logging, CORS allowlist, JSON body cap, global
  rate limit, shared error envelope, `/api/health`); Prisma 6.19.3 schema for six tables; initial
  migration SQL generated offline; catalogue + idempotent seed.
- Pricing research: official pages for OpenAI, Anthropic, Google, Mistral, DeepSeek, Together fetched
  2026-12-16; 17 models seeded in `server/prisma/catalogue.js`; `PRICING_SOURCES.md` and
  `MODEL_TIERS.md` written.
- Client: router/layout, landing page (copy mirrored in `LANDING_COPY.md`), workload form with
  dynamic lines, Zod validation, localStorage draft, pricing-catalogue loading, API submission.

**Commands executed and observed output:**
- `npm install` → 516 packages added (~2 min).
- `npm run test -w shared` → 16 tests passed.
- `DATABASE_URL=… npx prisma generate` → Prisma Client v6.19.3 generated.
- `npx prisma migrate diff --from-empty --to-schema-datamodel …` → exit 0, six tables in SQL.
- `npx vitest run` (server) → 12 tests passed (3 API, 5 catalogue, 4 migration).
- `npm run test -w client` → 7 tests passed (after fixing a default-import bug and duplicate
  `role="alert"` queries; both failures were real and fixed, not skipped).
- `npm run lint` → clean.
- `npm run typecheck` (`tsc --noEmit`) → clean after resolving Vite/Node type globals, unknown
  narrowing, and Express handler signatures.
- `npm run build` → Vite build succeeded: 134 modules, JS 391.00 kB (gzip 119.39 kB), CSS 27.31 kB
  (gzip 5.86 kB).
- `npm test` → all three suites green: shared 16, server 12, client 7.

**Not done / blocked:**
- `prisma migrate dev` and `npm run db:seed` were **not** executed: `server/.env` does not exist yet.
- Deployment, CI, Recharts dashboard, LLM intake, Resend, public reports: pending at that point.
- The pre-commit hook reported an incomplete Mimosa library-source scan; no project-wide security
  verification is claimed.

**Tests:** 35 passing in total, all executed (not inferred). See `TESTS.md`.

**Next:** cost engine implementation and report API (Day 2 tasks).

---

## 2026-12-16 — Feature build (compressed cadence; parallel workstreams)

**Objective:** complete the MVP implementation: deterministic engine, public report APIs, LLM intake
with cost controls, intake/review UI, results dashboard, shareable public reports with OG images, lead
capture with Resend, CI, and full integration.

**Approach:** five parallel subagents with disjoint file ownership (cost engine; LLM intake service;
intake/review UI; CI; bookkeeping), while the integrator built the report/pricing/lead/privacy/OG
layer, the dashboard, the server-rendered public page, and assembled/verified everything.

**Implemented:**
- **Cost engine** (`server/src/services/cost/`): nano-USD money helpers, documented routing matrix,
  catalogue queries, baseline, fixed pipeline routing → downgrade → caching → batch → Meterline,
  recommendations/thresholds, strict error class. 8 modules, 32 tests.
- **Report/privacy APIs**: pricing endpoint, report creation with server-side recomputation and one
  transaction, public report allowlist sanitizer, server-rendered `/r/:publicId`, dynamic OG image
  (Satori + resvg, bundled OFL Inter fonts, LRU cache, text-free fallback), lead capture with dedupe
  and a server-side Resend REST client.
- **LLM intake** (`server/src/services/llm/`): full prompts (mirrored in `PROMPTS.md` and enforced by
  a test), OpenAI-compatible client with strict Zod validation and one repair attempt, 20 s timeout,
  fail-closed $5/day budget guard using `llm_usage`, route/controller with shared error codes.
- **Intake/review UI**: extraction form with length counter, error/fallback states; mandatory review
  with inferred badges, "Needs your input" markers for nulls, explicit confirmation, then report
  creation as `llm_confirmed`.
- **Dashboard**: headline metrics, Recharts comparison + lever charts (lazy-loaded route), top-three
  options, per-line explanations/eligibility, honest limited/high-savings branches, share card and
  lead form.
- **CI**: GitHub Actions with MySQL 8.4 service, Prisma generate → migrate deploy → seed → lint →
  typecheck → tests → build. Static structure validated only; the workflow has not executed on GitHub.
- **Dependency hygiene**: an agent-generated, unused shadcn-style UI kit and 10 unused client
  dependencies were deleted (`@radix-ui/*`, `react-hook-form`, `cva`, `clsx`, `lucide`, `tailwind-merge`);
  only used dependencies remain.

**Commands executed and observed output (final state):**
- `npm test` → shared **16 passed**; server **117 passed + 3 skipped** (DB-gated integration);
  client **23 passed**. Total **156 passed, 3 skipped**.
- `npx vitest run test/unit/cost` → 32 tests passed (engine 20, money 5, matrix 3, catalogue 4).
- `npx vitest run test/unit/llm` → 33 tests passed (client, budget, intake, prompts, repository).
- `npm run lint` → clean.
- `npm run typecheck` (`tsc --noEmit`) → clean.
- `npm run build` → success: main JS 421.11 kB (gzip 125.48 kB), lazy `DashboardPage` chunk 435.43 kB
  (gzip 123.66 kB), CSS 29.84 kB (gzip 6.78 kB), Inter variable font assets (latin 48.36 kB, latin-ext
  85.16 kB).
- OG render smoke test: dynamic PNG **85,433 bytes, 1200×630**; static fallback **10,175 bytes**.
- A local `server/.env` does **not** exist, so migrations, seed and DB integration tests were not run.

**Real issues found and fixed (not skipped):**
- Dashboard `FormField` named-vs-default import; dashboard test matcher misuse; missing per-line
  assumptions on the public page; dead UI kit/unused dependencies; a fake API-key literal in an LLM
  test flagged by the security hook (replaced with a runtime-generated synthetic value); Express
  handler/type-check issues.

**Not done / blocked:**
- Apply migrations + seed + run the 3 DB integration tests (needs owner `server/.env` / `TEST_DATABASE_URL`).
- CI has not run on GitHub; no claim that CI passes.
- Deployment (Vercel frontend, backend host + managed MySQL), production smoke tests, Lighthouse,
  responsive/a11y measurements, three owner-run customer interviews, screenshots and demo video.
- Full Mimosa/security scan was not completed; no project-wide security certification is claimed.

**Git history note:** one subagent created a bulk snapshot commit despite the no-commit instruction.
It was reviewed and retained as genuine same-day work (message corrected, dates untouched); later
feature work was committed separately with Conventional Commit messages: `dcc17bc`, `6089ffc`,
`134af7d`.

**Tests:** 156 passing, all executed; 3 DB-gated skipped. See `TESTS.md`.

**Next:** owner supplies `server/.env`; apply migration/seed; run integration tests; deploy; record
Lighthouse and interviews; finalize docs/evidence.
