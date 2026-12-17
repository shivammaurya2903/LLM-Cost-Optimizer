# TokenPilot — Technical Decisions (ADRs)

Status: v1.0 draft for owner review (2026-12-16). Every ADR states the decision actually planned
for implementation; deviations discovered during build are recorded here before code changes.

---

## ADR-001 — Monorepo with npm workspaces (`client`, `server`, `shared`)

**Context.** One product, one deploy pipeline, one shared contract. Six-day budget forbids overhead.
**Decision.** npm workspaces at the repo root. `client/` = Vite + React (JavaScript) + Tailwind CSS +
Recharts. `server/` = Express 5 + Prisma + Zod. `shared/` = Zod schemas, enums and constants consumed
by both sides. Root scripts orchestrate lint/typecheck/test/build/dev.
**Consequences.** One lockfile and CI job; the workload contract exists once. Vercel builds the
`client/` workspace; backend host builds `server/`.
**Alternatives rejected.** Two unrelated repos (contract drift, two CI pipelines); Next.js (brief
requires Vite).

---

## ADR-002 — JavaScript only; type checking via `tsc` with `checkJs`

**Context.** The brief bans TypeScript application sources but CI must run a real type-check.
**Decision.** All sources are `.js`/`.jsx`. Root `tsconfig.json` enables `allowJs`, `checkJs`,
`noEmit`, `jsx: react-jsx`, `skipLibCheck`, `strict: false` (pragmatic for untyped Express handlers).
Cost engine, money utilities, and shared schemas carry full JSDoc annotations; CI runs
`tsc --noEmit`. No `.ts`/`.tsx` files exist in the repo.
**Consequences.** Meaningful checking where types are declared without typing the entire app.
`strict:false` is a deliberate, documented trade-off, not an accident.
**Alternatives rejected.** `strict:true` with blanket `any` (noise without safety); skipping type-check
(violates CI requirement).

---

## ADR-003 — MySQL 8 + Prisma; internal BIGINT ids + random public ids

**Context.** Required stack. Public sharing needs unguessable, non-sequential identifiers.
**Decision.** MySQL 8.4 (local server installed; managed MySQL in production). Prisma migrations are
the only schema mechanism. Tables use `BIGINT AUTO_INCREMENT` internal PKs and a separate
`public_id CHAR(22)` generated from 16 random bytes (`crypto.randomBytes().toString('base64url')`)
with a unique index and collision retry. Engines InnoDB, charset utf8mb4, FKs with cascading deletes
for `workload_lines`.
**Consequences.** Internal ids never leave the API. Public ids are capability tokens; treated as
non-enumerable. No auth layer needed for MVP.
**Alternatives rejected.** UUID PKs (index bloat, needless complexity); exposing auto-increment ids
(enumeration risk).

---

## ADR-004 — Versioned pricing with dated snapshots; reports store computed snapshots

**Context.** Pricing changes and must be auditable per the brief (source, date checked, model ID,
pricing unit). Shared reports must not silently change when prices update.
**Decision.** `price_versions` rows carry provider, model id, display name, input/output/cached-input
USD per 1M tokens as `DECIMAL(12,6)`, cache-support and batch-discount capability, `source_url`,
`date_checked`, `effective_date`, `is_active`. Seeding is idempotent; a new research pass inserts new
rows and flips `is_active`. Report creation loads the active catalogue, computes, and persists both a
`pricing_snapshot` JSON (model ids + prices + dates used) and a `results_snapshot` JSON (full lever and
per-line breakdown). `GET` endpoints return the stored snapshot; nothing is recomputed on read.
**Consequences.** Historical reproducibility; `PRICING_SOURCES.md` mirrors every row's provenance.
Older reports keep old prices, clearly dating the estimate.
**Alternatives rejected.** Recomputing on every read (numbers drift under shared links); hard-coded
price constants (untraceable, violates auditability).

---

## ADR-005 — Model catalogue, quality tiers, and the routing heuristic

**Context.** Feature A requires flagship/mid/small models across six providers; Feature C requires
"intelligent routing" but no routing-eligibility input field exists.
**Decision.** `model_tiers` (provider, model_id, tier ∈ flagship|mid|small, context window, quality
notes, evidence_url, supports_caching, supports_batch) is seeded from official docs and public model
cards; where a tier claim is judgment rather than vendor documentation it is labelled an assumption in
`MODEL_TIERS.md`. **Routing and downgrade are deterministic, documented heuristics**, never presented
as measured outcomes:

- `task_type` ∈ `classification | extraction | summarization | support_chat | content_generation | code | reasoning`
- `quality_requirement` ∈ `highest | high | balanced | cost_first`

Routing-eligible share (share of requests that may move to the provider's **small** model):

| Task type | highest | high | balanced | cost_first |
|---|---|---|---|---|
| classification | 30% | 45% | 60% | 75% |
| extraction | 25% | 40% | 55% | 70% |
| summarization | 20% | 35% | 50% | 65% |
| support_chat | 15% | 30% | 45% | 60% |
| content_generation | 5% | 15% | 30% | 40% |
| code | 0% | 10% | 20% | 30% |
| reasoning | 0% | 5% | 10% | 15% |

Downgrade: of the non-routed remainder, flagship lines move to the same provider's mid-tier model
(else small when no mid exists); mid lines stay mid (routing already serves discretionary traffic from
small). Small lines are already minimal. Models are compared only within a provider so capabilities
and contractual surface stay plausible. All percentages are product assumptions shown in
`COST_ENGINE.md`, surfaced in explanations, and excluded from any "guaranteed" claim.
**Consequences.** Routing is explainable ("classification at 'balanced' → up to 60% of requests fit a
small model"), deterministic and testable.
**Alternatives rejected.** Inventing hidden ML-based routing (opaque, untestable); adding an
unrequested input field (review may still choose this; ADR updated if so).

---

## ADR-006 — Money as integer nano-USD inside the engine; DECIMAL at rest

**Context.** Floating-point drift would make results non-deterministic and break cent-level tests.
**Decision.** Prices are USD per 1M tokens with ≤6 decimals. Internally: `price_nUSD_per_1M =
round(price_usd × 1e9)` (fits exactly in a JS safe integer), and each component cost is
`round(tokens × price_nUSD_per_1M / 1e6)` nano-USD. Components are summed as integers; USD output is
formatted to 6 decimals. API/DB store `DECIMAL(12,6)`; percent values `DECIMAL(7,4)`.
**Consequences.** Same inputs + same catalogue always produce the same outputs, testable to the
smallest stored unit. Rounding is per component and documented; totals may differ from naive
full-precision math by ≤1 nano-USD per component.
**Alternatives rejected.** Raw floats (drift); BigInt decimal library (dependency weight for a
six-day MVP).

---

## ADR-007 — Fixed optimization pipeline with marginal contribution accounting

**Context.** Five levers can overlap; the brief forbids applying two discounts to the same token or
workload portion and requires per-lever contributions.
**Decision.** One ordered pipeline on per-line request portions:

1. **Routing** — routable share → small model; remainder stays on baseline model.
2. **Downgrade** — flagship remainder → mid model (per ADR-005).
3. **Caching** — on **realtime-only** requests ((1 − batch share) of each model portion):
   `repeated_prefix_share × input tokens` pay the documented cached-input price. Cache-write premium
   and TTL misses are **not** modeled; disclosed in UI text and `COST_ENGINE.md`.
4. **Batch** — batch-eligible share of requests gets the provider's documented batch multiplier
   applied to their input+output cost on the selected model. Batch traffic receives **no** cache
   discount (conservative stacking rule).
5. **Meterline discount** — 20% assumption applied to the residual optimized total.

Per-lever contribution = cost immediately before − cost immediately after its step. The engine
returns both the lever contributions and the total savings; a test asserts
`sum(contributions) === totalSavings` for multi-lever fixtures. "Alternative model cost" is computed
separately as an informational full-switch reference and is **not** added to the optimized total.
**Consequences.** No portion can be discounted twice, explanations map to real arithmetic, and the
accounting invariant is machine-checked.
**Alternatives rejected.** Independent savings per lever summed (double counts model moves);
optimize-first-discount-later ambiguity (unstable ordering).

---

## ADR-008 — Batch modeling: request-share multiplier, provider capability gate

**Context.** Providers publish different batch programs; not every catalogue model supports batch.
**Decision.** `batch_eligible_share` is interpreted as the share of **requests** moved to batch. The
lever only produces savings when the serving model's provider documents a batch discount (value stored
in `price_versions` from research; commonly 50%, verified per source at research time). Batch-discounted
cost = request share × (input+output cost on the serving model) × (1 − discount). Output tokens are
included because batch programs discount both directions. Ineligible lines produce 0 savings and an
explicit "provider/model has no documented batch API" explanation.
**Consequences.** Conservative, auditable per provider. Users with mixed providers see partial batch
eligibility naturally.
**Alternatives rejected.** Assuming 50% for every provider (fabricates savings); modeling DeepSeek
off-peak discounts as batch (different program — noted as out of scope in `COST_ENGINE.md`).

---

## ADR-009 — Caching modeling: documented cached-input prices only, steady-state

**Context.** Cache programs differ (automatic vs explicit, TTLs, write premiums, storage fees).
**Decision.** A line is caching-eligible only when the model has a documented `cached_input_usd_per_1m`
and the user's `repeated_prefix_share > 0`. Savings apply to the repeated-prefix share of input tokens
on realtime traffic, valued at the difference between standard and cached input price (per serving
model after routing/downgrade). Cache **write** penalties, TTL miss rates and provider storage fees are
not modeled; this is stated in the dashboard footnote and `COST_ENGINE.md`. Providers without a
documented cached-input price are marked ineligible with a reason.
**Consequences.** Never overstates caching; real invoices may differ in either direction.
**Alternatives rejected.** Applying generic "90% off" assumptions (fabricated); modeling TTL expiry
probabilistically (needs data users don't have).

---

## ADR-010 — Meterline 20% is an assignment assumption, labeled everywhere

**Context.** The brief introduces a "20% Meterline committed-capacity discount"; no public provider
offers it universally. Presenting it as real would be dishonest.
**Decision.** The engine applies 20% to the residual optimized cost (step 5), stores
`meterline_discount_percent = 20.00`, and flags it in the API snapshot, dashboard footnote, public
report footnote and README as an **assignment assumption**, not an actual provider-wide discount and
not a guarantee. The > $1 000 savings CTA routes to Meterline as the vendor offering that hypothetical
committed-capacity arrangement.
**Consequences.** Estimates remain defensible; the CTA has a coherent story.
**Alternatives rejected.** Omitting the discount (drops a required feature); burying it in a tooltip
(misleading).

---

## ADR-011 — LLM intake: OpenAI-compatible client, strict schema, repair, fallback

**Context.** The brief fixes no provider. Keys must stay server-side; output must be review-gated.
**Decision.** `server/src/services/llm/` implements a fetch-based OpenAI-compatible chat-completions
client (`LLM_BASE_URL`, `LLM_MODEL`, temperature 0, JSON response mode when supported) with a 20 s
AbortSignal timeout and no key logging. Output is parsed tolerantly (strip fences) then validated by a
strict Zod schema: nullable fields for unknown numbers; per-field `inferred`/`confidence` metadata;
`followUpQuestions`; descriptions may never fabricate usage values. One repair attempt feeds validation
errors back; on second failure the API returns `LLM_INVALID_RESPONSE` (422) and the client offers
manual entry. The prompt explicitly forbids arithmetic/pricing and is duplicated verbatim in
`PROMPTS.md` with a test asserting the mirror. The review screen requires explicit confirmation before
the cost engine runs.
**Consequences.** One adapter covers OpenAI/DeepSeek/Mistral/Together-compatible endpoints; adding a
non-compatible provider (Gemini/Anthropic native APIs) is a documented extension, chosen at review Q2.
**Alternatives rejected.** Client-side LLM calls (exposes keys); trusting JSON schema loosely (crashes).

---

## ADR-012 — LLM budget guard: pre-call check, post-call usage accounting, fail-closed

**Context.** Hard $5/day cap required; spend must be observable.
**Decision.** Before each LLM call, `llmUsageRepo.todaysSpend()` (SUM over `llm_usage.usage_date = today`)
is compared to `LLM_DAILY_BUDGET_USD` (default 5). At/over cap → 503 `BUDGET_EXHAUSTED`, no call.
On success, input/output token counts from the provider response are recorded with an estimated cost
computed from `LLM_INPUT_USD_PER_1M` / `LLM_OUTPUT_USD_PER_1M` env defaults (documented, admin-tunable;
not customer pricing). Rate limits (intake 5/10 min, 20/day/IP) cap abuse. If the database is
unavailable, intake fails closed (503) rather than skipping accounting. Post-call insert failures are
logged with the estimated spend.
**Consequences.** Worst-case overshoot is bounded by one request's cost under normal operation.
Single-instance assumption documented.
**Alternatives rejected.** In-memory counters only (lost on restart); no cap (violates requirement).

---

## ADR-013 — Public reports: sanitizer allowlist + server-rendered share page

**Context.** Share cards need crawler-visible meta tags (SPA JS is unreliable for crawlers), and the
public surface must exclude PII and internal identifiers.
**Decision.** `sanitisePublicReport()` is an **allowlist** projection (never a denylist): public id,
created date, currency, headline costs/savings/percent, Meterline flag, pricing snapshot date, lever
contributions, per-line provider/model/display name/cost figures/eligibility explanations, and
recommendation text generated server-side. Forbidden by construction: email, company, role, spend band,
raw prompts, extracted descriptions, notes, IP/IP hash (never stored at all), internal numeric IDs.
`GET /api/reports/:publicId` returns only this projection. Express serves `/r/:publicId` as a small
server-rendered HTML page (same projection, escaped output, OG/Twitter tags referencing
`/api/reports/:publicId/og.png`); a Vercel rewrite can expose it on the frontend domain. Public JSON
response includes `Cache-Control` and no-store is not needed (immutable snapshot).
**Consequences.** Reliable social previews and a genuinely privacy-safe API; slight duplication of
report layout between SPA and server HTML (accepted for six-day scope).
**Alternatives rejected.** SPA-only meta tags (broken previews); denylist filtering (leaks on schema
growth).

---

## ADR-014 — OG images via Satori + resvg, LRU-cached, with static fallback

**Context.** Requirement: dynamic Open Graph image, deployed on an arbitrary Node host.
**Decision.** `GET /api/reports/:publicId/og.png` renders a 1200×630 PNG from the sanitized snapshot
using `satori` (React `createElement` tree) and `@resvg/resvg-js`, with a bundled OFL-licensed Inter
font. Results cached in-process by `publicId:snapshotDate` (LRU, 1 h TTL) with `Cache-Control:
public, max-age=3600`. On renderer failure, a static branded PNG is served (still valid metadata).
Renderer input is escaped/truncated to fixed lengths.
**Consequences.** No external OG service; small cold-start cost on first share; native binary
availability must be verified on the chosen host during Day 5 (risk R13).
**Alternatives rejected.** Vercel-only `@vercel/og` (backend is not on Vercel); static-only OG image
(fails "dynamic" requirement).

---

## ADR-015 — Rate limiting and request-size limits (single instance)

**Context.** Abuse protection with minimal infrastructure on a six-day MVP.
**Decision.** `express-rate-limit` in-memory stores, keyed by IP: global 120/min; `/api/intake`
5/10 min + 20/day; `/api/reports` 20/min; `/api/leads` 5/hour; public reads 60/min. JSON bodies capped
at 100 kb; intake text capped at 4 000 chars (Zod); report payload capped at 20 lines.
**Consequences.** Adequate for a single-instance MVP; multi-instance deployments would need a shared
store (documented limitation, not silently ignored).
**Alternatives rejected.** Redis store (extra service for MVP scope).

---

## ADR-016 — Leads: app-level dedupe, Resend best-effort notification

**Context.** Duplicate submissions and email reliability.
**Decision.** `leads` rows are separate from reports. Email is normalized (trim + lowercase) and
validated with Zod. Before insert, a transaction checks for an existing (email, report_id) pair; if
present, blank optional fields are filled and no duplicate row is created (MySQL unique indexes with
NULL report ids cannot enforce this alone). Rate limit applies per IP. On success, Resend sends a team
notification when `RESEND_API_KEY` and `LEAD_NOTIFICATION_TO` are configured; send failures are logged
and never fail the request. No IP, no open/click tracking.
**Consequences.** Idempotent-ish lead capture; silent email failures visible in logs only (acceptable
MVP trade-off, documented).
**Alternatives rejected.** Synchronous failure on email errors (worse UX for a successful capture).

---

## ADR-017 — Client state: localStorage draft, sessionStorage intake handoff, explicit merge

**Context.** "Save form state across reloads" and "never silently replace user-entered data".
**Decision.** Manual workload draft persists in `localStorage` (`tokenpilot.draft.v1`), with a visible
"Clear draft" control and versioned schema (ignored if shape changes). Intake review data lives in
`sessionStorage` until the user confirms; confirmation merges per line. If the user already had manual
lines, the review screen shows the merge explicitly (replace vs append) — nothing is overwritten
without a choice. Server errors never clear local input.
**Consequences.** Predictable, recoverable UX; no account storage needed.
**Alternatives rejected.** IndexedDB (overkill); auto-merging silently (violates requirement).

---

## ADR-018 — API shape: thin routes/controllers, services own logic, consistent error envelope

**Context.** Clear separation required; frontend must never be trusted for money.
**Decision.** Routes only wire middleware → controllers (HTTP mapping) → services (business logic) →
repositories (Prisma). All money calculations live in `services/cost/` and run only on the server; the
client submits raw workload fields. Errors use `{ error: { code, message, details?, requestId } }`;
500s never include stack traces or SQL. Health endpoint is DB-free and unauthenticated.
Added endpoints beyond the suggested list are documented in `API.md`: `GET /api/models`,
`GET /api/reports/:publicId/og.png`, `GET /r/:publicId`, `DELETE`-free by design.
**Consequences.** Testable layering; supertest tests target `app.js` without starting a port.
**Alternatives rejected.** Fat controllers (untestable); tRPC (not REST as specified).

---

## ADR-019 — Testing strategy: pure-unit engine tests + DB-gated integration + jsdom UI tests

**Context.** ≥8 tests required with ≥5 engine and ≥2 LLM validation tests; CI needs a real MySQL.
**Decision.** Vitest workspace: `server` unit tests (engine, money, prompts, sanitiser, LLM parse with
mocked fetch) run without DB; integration tests (reports persistence, leads, public API, migrations)
require `TEST_DATABASE_URL` and are skipped-with-reason locally when absent, always run in CI against a
MySQL 8 service. Client tests use jsdom + React Testing Library (form rows, persistence, review gating,
dashboard branches). Supertest exercises the Express app. No test touches real LLM/Resend; fetch and
mailer are mockable seams.
**Consequences.** Fast local loop; CI is the authority for DB integration evidence.
**Alternatives rejected.** Mocking Prisma entirely (misses schema bugs); requiring Docker locally
(unavailable on this machine).

---

## ADR-020 — CI: GitHub Actions with MySQL service, lint + typecheck + tests + client build

**Context.** Required CI gates; no paid services.
**Decision.** `.github/workflows/ci.yml` on push/PR: Ubuntu, Node 22, npm cache, `npm ci`,
`prisma generate`, `prisma migrate deploy` against a `mysql:8.4` service container, `npm run lint`,
`npm run typecheck`, `npm test`, client `npm run build`. Secrets are never needed; LLM/Resend are
mocked. Cache keyed on lockfile. Failing any gate fails the job.
**Consequences.** Reproducible verification; migration drift caught early.
**Alternatives rejected.** Single `npm test` job without migrate (flaky schema assumptions).

---

## ADR-021 — Deployment: Vercel frontend; Railway (or Render + managed MySQL) backend

**Context.** Brief requires Vercel frontend and Render-or-equivalent backend; Render has no native
MySQL.
**Decision.** Frontend: Vercel project rooted at `client/`, `VITE_API_BASE_URL` set in project env,
rewrites for `/r/*` to the API (optional, for pretty share URLs). Backend: Railway Node service + MySQL
(the "or equivalent" option) **or** Render Node service + managed MySQL — owner account availability
decides on Day 5. Render/Railway runs `prisma migrate deploy` on release and serves `GET /api/health`.
`CLIENT_ORIGINS` allowlists the Vercel domain. All secrets live in host dashboards, never the repo.
**Consequences.** One less integration seam (DB next to API) on Railway; documented in README with
real URLs once deployed.
**Alternatives rejected.** Supabase/Firebase/PlanetScale-only Postgres-based options (Postgres ban,
Postgres-based providers); serverless API on Vercel (brief assigns backend elsewhere and OG renderer
needs Node).

---

## ADR-022 — Documentation and evidence discipline

**Context.** The brief forbids fabricated evidence and requires 19 root documents.
**Decision.** All required docs exist from Day 1 as skeletons with visible `PLACEHOLDER — not yet
measured/collected` markers. `BUILD_LOG.md` is appended only with commands actually run and outcomes
observed per session. `TESTS.md` records real suite runs (counts, commands, dates). `PRICING_SOURCES.md`
cites URLs with dates checked. `CUSTOMER_CONVERSATIONS.md` stays placeholder until the owner conducts
interviews (never invented). `RETRO.md` is written Day 6 from actual events. Screenshots/video are
captured from the running app. Checklist statuses change only with linked evidence.
**Consequences.** A truthful submission, including honest gaps if any remain.
**Alternatives rejected.** Writing polished docs ahead of implementation (would fabricate).

---

## Open decisions — resolved by owner (2026-12-16)

| # | Decision | Resolution |
|---|---|---|
| Q1 | Session cadence for the five-calendar-day commit rule | **Compressed sessions**, chosen knowingly; fewer than five commit dates may result and will be reported honestly (GIT-2/ACC-21) |
| Q2 | LLM provider for intake | **OpenAI** family via the OpenAI-compatible client (ADR-011), key server-side only |
| Q3 | Local MySQL credentials | **Owner fills `server/.env`** from `.env.example`; dedicated user and `tokenpilot`/`tokenpilot_test` databases |

---

## Implementation addenda (2026-12-16)

- **ADR-013:** public share links resolve to the SPA route `${PUBLIC_APP_URL}/share/:publicId`,
  while `${PUBLIC_API_URL}/r/:publicId` remains the server-rendered preview/OG target; the optional
  Vercel rewrite is not configured. Server-rendered pages have `noindex, noarchive`, a strict CSP,
  escaped text and the allowlist projection; ids are 22-character base64url values from 16 random
  bytes.
- **ADR-014:** dynamic OG images use Satori + resvg with bundled OFL Inter `woff` fonts (license file
  committed) and a 1-hour LRU cache (max 100). The fallback is a text-free branded PNG so it cannot
  fail on font loading.
- **ADR-016:** Resend is integrated over its REST API with native `fetch` (no SDK dependency), an
  8-second timeout, and best-effort semantics: a failed email never fails lead capture and is logged
  without PII.
- **ADR-017:** the explicit merge choice between a pre-existing manual draft and an intake review
  draft is **not** implemented. The review flow uses its own session draft and never modifies the
  manual localStorage draft, so user-entered data is not silently replaced, but the planned merge UX
  remains a gap.
- **ADR-023 (new) — Client dependency discipline.** A subagent-generated, unused shadcn-style UI kit
  was deleted together with 10 unused dependencies (`@radix-ui/*`, `react-hook-form`,
  `class-variance-authority`, `clsx`, `lucide-react`, `tailwind-merge`). Only used packages remain;
  new dependencies must justify their bundle impact. Recharts stays isolated in the lazy dashboard
  chunk.
- **Prisma pin:** Prisma remains at 6.19.3 (classic `prisma-client-js`), as documented in
  `DATABASE.md`; the registry's `latest` line at bootstrap was a Prisma 8 release candidate.
