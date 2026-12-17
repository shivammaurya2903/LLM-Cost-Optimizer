# TokenPilot — Requirements Checklist

Status legend: `[ ]` not started · `[~]` in progress · `[x]` done & verified · `[!]` blocked · `[E]` external (owner-run, cannot be fabricated)

This checklist is the acceptance ledger. Every row is traced from the master development prompt
(sections 2–15). Evidence must point at real files, commands, test runs, or URLs — never planned
outcomes. Statuses are updated only when the underlying work is actually verified.

---

## Technology stack (master prompt §2)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| STACK-1 | Frontend uses React | [ ] | |
| STACK-2 | Frontend uses JavaScript, not TypeScript/TSX source files | [ ] | |
| STACK-3 | Frontend uses Vite | [ ] | |
| STACK-4 | Frontend uses Tailwind CSS | [ ] | |
| STACK-5 | Frontend uses Recharts | [ ] | |
| STACK-6 | Backend uses Node.js + Express.js in JavaScript | [ ] | |
| STACK-7 | Database is MySQL 8+ | [ ] | |
| STACK-8 | ORM is Prisma, with Prisma migrations | [ ] | |
| STACK-9 | Validation uses Zod | [ ] | |
| STACK-10 | Tests use Vitest, React Testing Library, Supertest | [ ] | |
| STACK-11 | Resend is used for email | [ ] | |
| STACK-12 | GitHub Actions is used for CI | [ ] | |
| STACK-13 | Frontend deployed to Vercel | [ ] | |
| STACK-14 | Backend deployed to Render or equivalent | [ ] | |
| STACK-15 | No PostgreSQL/Supabase/MongoDB/Firebase as primary database | [ ] | |
| STACK-16 | JSDoc + tsc JavaScript-check mode used to satisfy CI type-check | [ ] | |

---

## Feature A — Workload input (§4A)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| FA-1 | Form supports multiple workload lines | [ ] | |
| FA-2 | Each line captures provider | [ ] | |
| FA-3 | Each line captures model | [ ] | |
| FA-4 | Each line captures requests per month | [ ] | |
| FA-5 | Each line captures input tokens per request | [ ] | |
| FA-6 | Each line captures output tokens per request | [ ] | |
| FA-7 | Each line captures task type | [ ] | |
| FA-8 | Each line captures quality requirement | [ ] | |
| FA-9 | Each line captures repeated-prefix share | [ ] | |
| FA-10 | Each line captures batch-eligible share | [ ] | |
| FA-11 | Supports OpenAI | [ ] | |
| FA-12 | Supports Anthropic | [ ] | |
| FA-13 | Supports Google Gemini | [ ] | |
| FA-14 | Supports Mistral | [ ] | |
| FA-15 | Supports DeepSeek | [ ] | |
| FA-16 | Supports at least one hosted open-weight model | [ ] | |
| FA-17 | Includes flagship, mid-tier and small models where supported/documented | [ ] | |
| FA-18 | Dynamic add/remove of workload lines | [ ] | |
| FA-19 | Input validation with clear errors | [ ] | |
| FA-20 | Clear labels + helpful descriptions | [ ] | |
| FA-21 | Form state saved across browser reloads | [ ] | |
| FA-22 | Mobile-friendly form | [ ] | |
| FA-23 | Never silently replaces user-entered data | [ ] | |

---

## Feature B — Plain-English intake (§4B)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| FB-1 | Users can describe workload in plain English | [ ] | |
| FB-2 | Server-side LLM API extracts structured workload JSON | [ ] | |
| FB-3 | Full system prompt documented in PROMPTS.md | [ ] | |
| FB-4 | Full user prompt documented in PROMPTS.md | [ ] | |
| FB-5 | Strict Zod validation of LLM output | [ ] | |
| FB-6 | Inferred fields are marked | [ ] | |
| FB-7 | Uncertainty preserved (no invented usage figures) | [ ] | |
| FB-8 | Extracted values shown for review | [ ] | |
| FB-9 | User confirmation required before calculations | [ ] | |
| FB-10 | Manual-entry fallback available | [ ] | |
| FB-11 | Invalid LLM responses handled without crashes | [ ] | |
| FB-12 | LLM timeouts handled | [ ] | |
| FB-13 | Maximum input length enforced | [ ] | |
| FB-14 | Rate limiting on the intake endpoint | [ ] | |
| FB-15 | Hard $5/day LLM spend cap enforced | [ ] | |
| FB-16 | LLM API key never exposed to the browser | [ ] | |
| FB-17 | LLM is instructed not to calculate prices/savings | [ ] | |

---

## Feature C — Deterministic cost engine (§4C)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| FC-1 | Engine is isolated, testable JavaScript modules | [ ] | |
| FC-2 | Baseline monthly input-token cost | [ ] | |
| FC-3 | Baseline monthly output-token cost | [ ] | |
| FC-4 | Total baseline monthly cost | [ ] | |
| FC-5 | Alternative model costs | [ ] | |
| FC-6 | Caching savings | [ ] | |
| FC-7 | Batch savings | [ ] | |
| FC-8 | Routing savings | [ ] | |
| FC-9 | Meterline discount | [ ] | |
| FC-10 | Final optimized monthly cost | [ ] | |
| FC-11 | Monthly and annual savings | [ ] | |
| FC-12 | Official provider pricing used, with source + date checked + model ID + pricing unit stored | [ ] | |
| FC-13 | Optimizations applied sequentially; no double discounting | [ ] | |
| FC-14 | Optimization order and assumptions documented | [ ] | |
| FC-15 | Meterline discount explicitly identified as an assignment assumption | [ ] | |
| FC-16 | No claim that savings are guaranteed | [ ] | |

---

## Feature D — Results dashboard (§4D)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| FD-1 | Shows current monthly spend | [ ] | |
| FD-2 | Shows optimized monthly spend | [ ] | |
| FD-3 | Shows estimated monthly savings | [ ] | |
| FD-4 | Shows estimated annual savings | [ ] | |
| FD-5 | Shows savings percentage | [ ] | |
| FD-6 | Per-workload explanation | [ ] | |
| FD-7 | Top three eligible optimization options | [ ] | |
| FD-8 | Contribution of each optimization lever | [ ] | |
| FD-9 | Recharts used for visualizations | [ ] | |
| FD-10 | Explains why each recommendation is made | [ ] | |
| FD-11 | > $1 000 monthly savings → relevant Meterline conversion CTA | [ ] | |
| FD-12 | < $50 savings or already efficient → honest limited-opportunity message + price-drop alerts | [ ] | |
| FD-13 | Savings never exaggerated | [ ] | |

---

## Feature E — Lead capture (§4E)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| FE-1 | Accepts email | [ ] | |
| FE-2 | Optional company | [ ] | |
| FE-3 | Optional role | [ ] | |
| FE-4 | Optional monthly spend band | [ ] | |
| FE-5 | Persists reports, workload lines, leads in MySQL | [ ] | |
| FE-6 | Resend used for email notifications | [ ] | |
| FE-7 | Email validation | [ ] | |
| FE-8 | Rate-limited submissions | [ ] | |
| FE-9 | Duplicate/spam submissions avoided | [ ] | |
| FE-10 | Secrets never exposed | [ ] | |
| FE-11 | Lead information kept separate from public reports | [ ] | |

---

## Feature F — Shareable reports (§4F)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| FF-1 | Unpredictable public report ID | [ ] | |
| FF-2 | Public report URL | [ ] | |
| FF-3 | Public report never exposes email | [ ] | |
| FF-4 | Never exposes company name | [ ] | |
| FF-5 | Never exposes IP address or IP hash | [ ] | |
| FF-6 | Never exposes raw user prompts | [ ] | |
| FF-7 | Never exposes private notes | [ ] | |
| FF-8 | Never exposes internal database identifiers | [ ] | |
| FF-9 | Dynamic Open Graph image | [ ] | |
| FF-10 | Twitter/X metadata | [ ] | |
| FF-11 | Privacy-safe public report API | [ ] | |
| FF-12 | Proper metadata and social sharing previews | [ ] | |

---

## Database (§5)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| DB-1 | `reports` schema + migration | [ ] | |
| DB-2 | `workload_lines` schema + migration | [ ] | |
| DB-3 | `leads` schema + migration | [ ] | |
| DB-4 | `llm_usage` schema + migration | [ ] | |
| DB-5 | `price_versions` schema + migration | [ ] | |
| DB-6 | `model_tiers` schema + migration | [ ] | |
| DB-7 | InnoDB storage engine | [ ] | |
| DB-8 | Foreign keys defined | [ ] | |
| DB-9 | Appropriate indexes | [ ] | |
| DB-10 | DECIMAL used for monetary values | [ ] | |
| DB-11 | Transactions used for report + workload persistence | [ ] | |
| DB-12 | Parameterized access via Prisma only (no string-built SQL) | [ ] | |
| DB-13 | No committed credentials | [ ] | |
| DB-14 | Seed data limited to documented model metadata + pricing snapshots, clearly labelled | [ ] | |

---

## User interface (§6)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| UI-1 | Landing page exists and explains problem/product before data entry | [ ] | |
| UI-2 | Workload input page | [ ] | |
| UI-3 | Plain-English intake interface | [ ] | |
| UI-4 | Workload review screen | [ ] | |
| UI-5 | Results dashboard | [ ] | |
| UI-6 | Public shared report page | [ ] | |
| UI-7 | Lead capture interface | [ ] | |
| UI-8 | Polished, professional, developer-focused visual design with strong typography | [ ] | |
| UI-9 | Responsive layouts incl. mobile | [ ] | |
| UI-10 | Accessible contrast + focus states | [ ] | |
| UI-11 | Useful loading, error and empty states | [ ] | |
| UI-12 | No unnecessary decorative animation; no generic AI-generated look | [ ] | |

---

## API (§7)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| API-1 | `POST /api/intake` | [ ] | |
| API-2 | `POST /api/reports` | [ ] | |
| API-3 | `GET /api/reports/:publicId` | [ ] | |
| API-4 | `POST /api/leads` | [ ] | |
| API-5 | `GET /api/pricing` | [ ] | |
| API-6 | `GET /api/health` | [ ] | |
| API-7 | Any added endpoint documented with purpose (e.g. `/api/models`, `/api/reports/:id/og.png`, `/r/:id`) | [ ] | |
| API-8 | Clear separation: routes / controllers / services / repositories / validation | [ ] | |
| API-9 | All inputs validated at the backend boundary | [ ] | |
| API-10 | Consistent error response envelope | [ ] | |
| API-11 | Frontend-calculated prices/savings never trusted | [ ] | |

---

## Testing (§8)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| TEST-1 | Baseline cost calculations tested | [ ] | |
| TEST-2 | Input and output token calculations tested | [ ] | |
| TEST-3 | Multiple workloads tested | [ ] | |
| TEST-4 | Zero usage tested | [ ] | |
| TEST-5 | Model alternatives tested | [ ] | |
| TEST-6 | Caching eligibility tested | [ ] | |
| TEST-7 | Batch eligibility tested | [ ] | |
| TEST-8 | Sequential optimization tested | [ ] | |
| TEST-9 | No double-counting tested | [ ] | |
| TEST-10 | Meterline discount tested | [ ] | |
| TEST-11 | Invalid LLM JSON tested | [ ] | |
| TEST-12 | LLM schema validation tested | [ ] | |
| TEST-13 | Missing inferred fields tested | [ ] | |
| TEST-14 | Timeout fallback tested | [ ] | |
| TEST-15 | Public report privacy tested | [ ] | |
| TEST-16 | API input validation tested | [ ] | |
| TEST-17 | ≥ 8 automated tests total (≥5 cost engine, ≥2 LLM validation) | [ ] | |
| TEST-18 | Complete suite executed before marking features complete | [ ] | |
| TEST-19 | No test reported passing without execution evidence | [ ] | |

---

## Security & cost controls (§9)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| SEC-1 | Server-side secrets only | [ ] | |
| SEC-2 | Zod request validation everywhere | [ ] | |
| SEC-3 | Rate limiting | [ ] | |
| SEC-4 | Request length limits | [ ] | |
| SEC-5 | LLM timeout | [ ] | |
| SEC-6 | Daily $5 LLM budget enforced | [ ] | |
| SEC-7 | Safe error handling (no internals/stack traces/PII) | [ ] | |
| SEC-8 | Public report privacy filtering | [ ] | |
| SEC-9 | CORS restrictions | [ ] | |
| SEC-10 | Secure production configuration | [ ] | |
| SEC-11 | No API keys/full secrets/unnecessary PII in logs | [ ] | |

---

## Performance & accessibility (§10)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| PERF-1 | Lighthouse Performance ≥ 85 | [ ] | |
| PERF-2 | Lighthouse Accessibility ≥ 90 | [ ] | |
| PERF-3 | Lighthouse Best Practices ≥ 90 | [ ] | |
| PERF-4 | Lazy loading / code splitting where appropriate | [ ] | |
| PERF-5 | No unnecessarily large dependencies | [ ] | |
| PERF-6 | Keyboard navigation verified | [ ] | |
| PERF-7 | Form labels verified | [ ] | |
| PERF-8 | Contrast verified | [ ] | |
| PERF-9 | Focus states verified | [ ] | |
| PERF-10 | Responsive layouts verified | [ ] | |
| PERF-11 | Lighthouse claims only after actual runs | [ ] | |

---

## Documentation (§11)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| DOC-1 | `README.md` | [ ] | |
| DOC-2 | `ARCHITECTURE.md` | [ ] | |
| DOC-3 | `BUILD_LOG.md` | [ ] | |
| DOC-4 | `RETRO.md` | [ ] | |
| DOC-5 | `TESTS.md` | [ ] | |
| DOC-6 | `PRICING_SOURCES.md` | [ ] | |
| DOC-7 | `MODEL_TIERS.md` | [ ] | |
| DOC-8 | `PROMPTS.md` | [ ] | |
| DOC-9 | `GTM.md` | [ ] | |
| DOC-10 | `UNIT_ECONOMICS.md` | [ ] | |
| DOC-11 | `CUSTOMER_CONVERSATIONS.md` | [ ] | |
| DOC-12 | `LANDING_COPY.md` | [ ] | |
| DOC-13 | `METRICS.md` | [ ] | |
| DOC-14 | `IMPLEMENTATION_PLAN.md` | [x] | Drafted 2026-12-16 (this planning phase); maintained through Day 6 |
| DOC-15 | `REQUIREMENTS_CHECKLIST.md` | [x] | This file; updated at every day-close |
| DOC-16 | `TECHNICAL_DECISIONS.md` | [x] | Drafted 2026-12-16 |
| DOC-17 | `API.md` | [ ] | |
| DOC-18 | `DATABASE.md` | [ ] | |
| DOC-19 | `COST_ENGINE.md` | [ ] | |
| DOC-20 | Docs kept consistent with actual implementation | [ ] | |
| DOC-21 | No invented interviews/quotes/testimonials/verification/scores/deploy status/commits/log entries | [ ] | |
| DOC-22 | Placeholders clearly labelled until real evidence exists | [ ] | |

---

## Git workflow (§12)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| GIT-1 | Conventional Commits used | [ ] | |
| GIT-2 | Commits across at least five distinct calendar days | [E] | Depends on real daily sessions (schedule decision Q1) |
| GIT-3 | No faked commit dates or rewritten history | [ ] | |
| GIT-4 | Genuine incremental history (one module at a time) | [ ] | |

---

## Process requirements (§1, §13, §14)

| ID | Requirement | Status | Evidence |
|---|---|---|---|
| PROC-1 | Audit performed before coding | [x] | §0 of IMPLEMENTATION_PLAN.md; repository was empty |
| PROC-2 | Plan divided into six days and smaller tasks | [x] | IMPLEMENTATION_PLAN.md §4 |
| PROC-3 | Missing requirements / contradictions / risks identified | [x] | IMPLEMENTATION_PLAN.md §6–7 |
| PROC-4 | Plan reviewed before major implementation | [ ] | Awaiting owner review |
| PROC-5 | Plan adjusted to actual progress; nothing claimed unfinished | [ ] | Ongoing discipline |
| PROC-6 | Per-task reporting: objective, files, details, commands, tests, issues, next step | [ ] | Recorded per task/day |
| PROC-7 | Documentation updated from real implementation/evidence | [ ] | Ongoing discipline |

---

## Final acceptance (§15)

| ID | Acceptance criterion | Status | Evidence |
|---|---|---|---|
| ACC-1 | All six MVP features work | [ ] | |
| ACC-2 | Multiple workload lines supported | [ ] | |
| ACC-3 | Manual and LLM intake both work | [ ] | |
| ACC-4 | Inferred fields require review | [ ] | |
| ACC-5 | Manual fallback works | [ ] | |
| ACC-6 | Cost engine is deterministic | [ ] | |
| ACC-7 | No double-counting in optimizations | [ ] | |
| ACC-8 | Pricing sources documented | [ ] | |
| ACC-9 | Model tiers have evidence or clear assumptions | [ ] | |
| ACC-10 | Dashboard shows understandable recommendations | [ ] | |
| ACC-11 | Lead capture works | [ ] | |
| ACC-12 | Reports shareable and privacy-safe | [ ] | |
| ACC-13 | MySQL persistence works | [ ] | |
| ACC-14 | Automated tests pass | [ ] | |
| ACC-15 | CI runs lint, type-check, tests | [ ] | |
| ACC-16 | Application is deployed | [ ] | |
| ACC-17 | Lighthouse targets measured (real) | [ ] | |
| ACC-18 | Required documentation completed | [ ] | |
| ACC-19 | Three genuine customer interviews documented | [E] | Owner-run; no fabrication |
| ACC-20 | Screenshots and demo video available | [ ] | |
| ACC-21 | Git history reflects genuine development across required days | [E] | Coupled to Q1 schedule decision |

---

## Progress ledger

### 2026-12-16 — Day 1 evidence

Day 1 landed in `36069c7` (plan, checklist and ADR docs in `33aa8fe`). Statuses in the tables above
are not rewritten here; this ledger records only what the Day-1 runs verified, what is partial, and
what remains.

- **Verified — stack:** STACK-1, STACK-2, STACK-3, STACK-4, STACK-6, STACK-9, STACK-10, STACK-15,
  STACK-16. React 19 / Vite 8 / Tailwind 4 client in JavaScript, Express 5 server, shared Zod
  contracts, Vitest + React Testing Library + Supertest (35 tests executed), MySQL/Prisma as the only
  database, `tsc` checkJs typecheck clean.
- **Verified — UI/API/security:** UI-1, UI-2, UI-11; API-6, API-10; SEC-1, SEC-3, SEC-4, SEC-9,
  SEC-11. Landing/workload pages with loading, error and empty states; `/api/health` 200 and the
  shared 404 / malformed-JSON error envelope covered by supertest; server-only secrets, global rate
  limit, 100 kb JSON cap, CORS allowlist, no secrets/PII in logs.
- **Verified — Feature A:** FA-1–FA-21 and FA-23 by implementation and tests — all nine fields,
  six providers / 17 models, dynamic add/remove, validation, labels + help text, localStorage draft,
  multi-line support, and no silent replacement of user input. FA-22 responsive layout exists but has
  not been measured.
- **Verified — tests/process:** TEST-18 and TEST-19 for the 35 tests actually executed (shared 16,
  server 12, client 7); PROC-1, PROC-2, PROC-3. PROC-6/PROC-7 in progress.
- **Partial — stack/database (not applied):** STACK-7/STACK-8 and DB-1–DB-6, DB-8–DB-10,
  DB-12–DB-14 exist at schema/migration/seed (and config) level only; `prisma migrate` and the seed
  have not run because `server/.env` is still owner-supplied. DB-7 (InnoDB) and DB-11 (transactions)
  pending.
- **Partial — API/security/testing:** API-8 partial (routes, middleware and lib exist; services and
  repositories not built); SEC-2 partial (shared Zod schemas and validation middleware exist, only
  `/api/health` is wired); TEST-16 partial (malformed JSON and 404 envelope only); TEST-17 count met
  (35 ≥ 8) but the required cost-engine/LLM mix is not.
- **Pending:** UI-3–UI-7 (UI-8–UI-10 and UI-12 not yet assessed); API-1–API-5, API-7, API-9, API-11;
  SEC-5–SEC-8, SEC-10; Feature B (FB-1–FB-17), Feature C (FC-1–FC-16), Feature D (FD-1–FD-13),
  Feature E (FE-1–FE-11), Feature F (FF-1–FF-12); TEST-1–TEST-15 (cost engine, LLM, privacy); PERF;
  deployment.
- **Docs:** DOC-1–DOC-16, DOC-18 and DOC-19 exist (drafted or clearly labelled partial); PROMPTS.md is
  a labelled placeholder pending final prompt content. DOC-20–DOC-22 remain open.

### 2026-12-16 — Feature build (compressed; commits `dcc17bc`, `6089ffc`, `134af7d`)

Verified by implementation plus executed tests (**156 passing; 3 DB-gated skipped**; lint/typecheck
clean; production build succeeds):

- **Features B–F:** FB-1–FB-17 (prompts mirrored + test; strict schema; null unknowns; repair;
  timeout; manual fallback; rate limits; budget boundary + fail-closed; key server-side), FC-1–FC-16
  (deterministic engine; exact contribution sum; documented order/provenance; Meterline labeled),
  FD-1–FD-13 (all headline/lever/option/per-line views; Recharts; honest limited/high branches),
  FE-1–FE-11 (lead fields, MySQL model, Resend REST, validation, dedupe, separate table),
  FF-1–FF-12 (unguessable ids; allowlist privacy; OG/Twitter; server-rendered page; tested no PII).
- **UI-3–UI-7** built; loading/error/empty states exist. **API-1–API-11** implemented and documented;
  server recomputes all prices; consistent 422 envelope.
- **DB-11** transactions implemented; DB-1–DB-10 and DB-12–DB-14 remain at schema/migration/seed level
  until applied (owner `.env`).
- **SEC-2, SEC-5–SEC-8** implemented (boundary Zod, timeout, budget, safe errors, public filtering);
  SEC-10 partial (no production config verified). **STACK-5** Recharts, **STACK-11** Resend client,
  **STACK-12** CI workflow added (never executed).
- **TEST-1–TEST-17** covered by the engine/LLM/privacy/API suites; TEST-18/19 satisfied for runs above.
- **PROC-4** review completed (Q1–Q3); PROC-5/6/7 exercised and documented.

Pending / blocked:
- Apply migrations/seed and run the 3 DB integration tests (owner `server/.env`); CI execution on
  GitHub; deployment (STACK-13/14, ACC-16, SEC-10); Lighthouse and responsive/a11y measurement
  (PERF-1–PERF-11, ACC-17); interviews (ACC-19); screenshots/demo (ACC-20); multi-day commit coverage
  (GIT-2/ACC-21) limited by the compressed-cadence decision; ACC-13 remains unverified until the DB is
  actually exercised. ADR-017's explicit manual-draft merge prompt is not implemented; the manual
  draft is left untouched, so nothing is silently replaced.
