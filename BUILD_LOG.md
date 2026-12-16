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
  The owner chose to create it directly (dedicated MySQL user + `tokenpilot`/`tokenpilot_test`).
- Deployment, CI, Recharts dashboard, LLM intake, Resend, public reports: pending by plan.
- The pre-commit hook reported an incomplete Mimosa library-source scan; no project-wide security
  verification is claimed.

**Tests:** 35 passing in total, all executed (not inferred). See `TESTS.md`.

**Next:** cost engine implementation and report API (Day 2 tasks).
