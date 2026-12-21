# Tests

All results below were executed on 2026-12-20 in this repository. No result is inferred from an
earlier run. Detailed strategy notes are in [docs/TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md).

## Framework and commands

- **Runner:** Vitest 5.1.2 (shared, server, client).
- **API tests:** Supertest 7 against the Express app / small test apps.
- **Client tests:** React Testing Library 16 + user-event 14 + jsdom.
- **Type gate:** `tsc --noEmit` with `allowJs`/`checkJs` (JavaScript source, no TS migration).
- **DB integration:** dedicated **PostgreSQL** database via `TEST_DATABASE_URL` (UTF8); tests skip
  cleanly when it is not exported and are gated to avoid touching production data.

Run from repository root:

```bash
npm install
npm run db:generate
npm run lint
npm run typecheck
npm test                 # shared + server + client (DB-gated integration skipped unless TEST_DATABASE_URL is exported)
npm run build
# Dedicated integration run (after preparing tokenpilot_test and exporting TEST_DATABASE_URL):
npm run test:integration -w server
```

For the dedicated database: create `tokenpilot_test` with UTF8 encoding, apply migrations and seed
with `DATABASE_URL` pointing at it, export `TEST_DATABASE_URL` to that same database URL, then run
`npm run test:integration -w server`. Integration tests clean up only the rows they create.

## Latest executed results — 2026-12-20

### Standard suite (`npm test`, `TEST_DATABASE_URL` not exported)

| Command | Suite | Result |
|---|---|---|
| `npm run test -w shared` | Shared enums/contracts | **24 passed** (2 files) |
| `npm run test -w server` | Unit, API boundary, security/CORS, privacy, OG, schema, DB URL helpers | **222 passed, 5 skipped** (35 files passed + 2 skipped) |
| `npm run test -w client` | Landing, workload, scenario options, intake/review, dashboard, reports, pricing, model router, API URL helper | **32 passed** (12 files) |
| **Total** | | **278 passed, 5 skipped, 0 failed** |

The 5 skipped tests are exactly the DB integration tests below (skip by design when
`TEST_DATABASE_URL` is absent).

### Dedicated DB integration run (`tokenpilot_test`, PostgreSQL)

Verified against a temporary UTF8 PostgreSQL instance:
`DATABASE_URL="postgresql://.../tokenpilot_test" npm run db:deploy` applied all 3 migrations,
`npm run db:seed` inserted 17 catalogue entries, and `TEST_DATABASE_URL=... npm run test:integration -w server` ran:

| File | Tests | Result |
|---|---|---|
| `server/test/integration/reports-leads.test.js` | 3 | **passed** (report + lines persistence, privacy-safe read, lead dedupe/no leak, catalogue) |
| `server/test/integration/upgrade-flows.test.js` | 2 | **passed** (configurable scenario options, revoke→410→restore, expiry, versioned admin price update/history/diffs) |
| **Total** | **5** | **5 passed** |

Combined verified total with the test DB supplied: **283 passed, 0 failed**.

### Other gates

| Gate | Result |
|---|---|
| `npm run lint` | Clean (exit 0) |
| `npm run typecheck` | Clean (exit 0) |
| `npm run build` | Success; main JS 462.10 kB (gzip 147.33 kB) with `VITE_API_URL`, `useReport` chunk ~466 kB, CSS 44.71 kB; no >500 kB warning; Render API URL embedded, no localhost:5000 in production bundle |
| Local Lighthouse mobile 13.9.1 (prod preview) | Landing **96 / 100 / 100** (Perf/A11y/BP); `/app/new` **96 / 100 / 100** |
| Real browser draft check | Headless Chrome typed 5 fields and reloaded immediately; all values + model restored (`docs/evidence/draft-reload-check.txt`) |
| Live provider LLM call | **Not executed in this audit** (mocked tests only; server `.env` has a key configured) |
| Live Resend email | **Not executed / unconfigured** (`RESEND_API_KEY` empty locally; mocked tests pass) |
| GitHub Actions | **Not executed** (workflow exists; no `gh` CLI/auth; owner push required) |

## Test coverage by area

### Cost engine — ≥ 5 required, 31 executing tests

Files: `server/test/unit/cost/engine.test.js` (23), `options.test.js` (8), `money.test.js` (5),
`routingMatrix.test.js` (3), `catalogue.test.js` (4). Meaningful numeric assertions include:

1. **Baseline:** 100M input tokens @ $8/1M + 50M output @ $40/1M = $2,800 = 2,800,000,000,000 nUSD.
2. **Pipeline arithmetic / no double counting:** routing + downgrade + caching + batch + Meterline
   stage deltas sum exactly to baseline − optimized; every contribution is a non-negative integer.
3. **Caching:** only realtime portion `(1 - batchShare)`; undocumented cached price → ineligible;
   all-batch → caching ineligible; batch traffic never receives cache discount.
4. **Batch:** only documented discount; zero share / unsupported model → ineligible.
5. **Routing/downgrade:** provider without small tier ineligible; downgrade acts only on non-routed
   flagship remainder; mid/small handling.
6. **Meterline:** 20% of residual exact; configurable 10%/12%/0%; disabled lever; all-disabled
   invariant (optimized === baseline, zero savings); scenario labeling in assumptions/disclaimer.
7. **Edge cases:** zero usage → all zeros no NaN; negative values/shares/tasks invalid; monthly token
   ceiling and $1M report ceiling reject with `INVALID_LINE`/`COST_RANGE`; long-context warning;
   annual = 12 × monthly as exact micro-USD; alternatives informational only.
8. **Aggregation/contract:** multi-line totals, exact lever micro-sum, top-three eligible options,
   thresholds at $1,000 / $50 / 10% boundaries, deterministic explanation strings.

### Pricing, router, report/privacy, LLM/budget, leads/API

- **Pricing intelligence (service/module/repo):** freshness boundaries, stale/mixed/unknown summary,
  strict ISO date parsing, adjacent version diffs, recent changes, admin defaulting/validation
  (including cached price vs `supportsCaching`), transactional versioning, snapshot v2 mapping.
- **Model router (engine + API):** tier policy, capabilities/context/modalities unknown→excluded,
  provider allow/exclude, budget, honest latency (no measured metadata → no selection), deterministic
  ranking/tie-break, strict request body validation, catalogue-unavailable 503.
- **Public report privacy/lifecycle:** allowlist drops planted email/company/role/IP/prompt/notes/
  internal IDs; malformed snapshots don't throw; dynamic disclaimer 20/15/0%; revoked/expired 410 at
  API/HTML/OG; HTML escaping/CSP/OG/Twitter metadata; OG PNG 1200×630, cache keying, static fallback.
- **LLM intake/budget:** prompt mirror test (`docs/PROMPTS.md`), JSON fence stripping, strict schema
  rejects extra keys, null unknowns accepted, one repair with budget re-check, timeout→`LLM_TIMEOUT`,
  upstream errors sanitized (no body/key), missing usage → conservative estimate + warning,
  budget cap boundaries/fail-closed/insert failure/lock serialization, hard $5/day clamp, invalid
  pricing config fail-closed.
- **Leads/email:** validation of email/spend band/unknown fields/over-long fields; Resend request
  shape, not-configured skip, upstream failure non-fatal, dedupe per email/report, no PII leak.
- **Security/API shell:** defensive headers/no-store, CORS preflight allow/reject, admin 503/401/422,
  readiness 200/503/timeout, `/api/v1` aliases, 404/malformed JSON envelopes without stacks,
  report/intake/lead/OG/router boundary validation.
- **Schema/migration integrity:** DDL checks for init + additive upgrade migrations; six providers /
  17-model catalogue coverage and cache/batch invariants.

### Client (React Testing Library)

Landing (3), manual workload form (4, including pending-draft flush-on-unmount + restore), scenario
options (2), intake (3), review (3), dashboard (6, including disabled Meterline copy), reports (2),
pricing (2 + freshness 1 + history 1), model router (2).

## Known skipped/blocked tests and external verification

| Item | Status | Reason |
|---|---|---|
| 5 DB integration tests in standard `npm test` | **Skipped by design**, then **executed and passed** separately against `tokenpilot_test` | Avoid touching non-test DBs; CI sets `TEST_DATABASE_URL` |
| Live LLM extraction | Not executed | Would spend real provider budget; mocked unit tests cover transport/schema/timeout/budget |
| Live Resend notification | Not executed | `RESEND_API_KEY` not configured locally; mocked unit tests cover request/failure paths |
| GitHub Actions workflow | Not executed | Requires owner commit/push; local equivalents passed |
| Deployed Lighthouse | Pending | No deployment yet; local prod-preview Lighthouse passed primary pages |
| Load/penetration/axe browser suite | Not executed | Out of scope for this audit; targeted checks + unit tests used |

## Historical runs (for traceability)

- 2026-12-16 early scaffold: 35 passed (shared 16, server 12, client 7).
- 2026-12-16 compressed MVP build: 156 passed, 3 DB-gated skipped (shared 16, server 117+3 skipped,
  client 23).
- 2026-12-20 pre-audit baseline: 256 passed, 5 skipped (shared 24, server 205+5 skipped, client 27);
  integration 5 passed separately; build had >500 kB warning (main 703.03 kB).
- 2026-12-20 post-repair (this file): 260 passed, 5 skipped; integration 5 passed; combined 265;
  build main 461.19 kB with no chunk warning. Test/hook timeouts are explicitly 20 s in both Vitest
  configs to prevent plain environment/CPU slowdown flakiness (one router UI test timed out at the
  default 5 s during a heavily loaded local run, then passed alone in ~2 s; full rerun green).
