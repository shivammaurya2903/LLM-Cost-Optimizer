# Tests

Recorded only from executed runs. Commands are run from the repository root unless noted.

## Latest full run — 2026-12-16 (feature build)

| Command | Suite | Result |
|---|---|---|
| `npm run test -w shared` | Shared Zod contracts | **16 passed** |
| `npm test -w server` | Cost engine, LLM intake, API, privacy, OG, schema | **117 passed** + **3 skipped** |
| `npm run test -w client` | RTL: workload form, intake/review, dashboard | **23 passed** |
| **Total** | | **156 passed, 3 skipped** |

Skipped (not failures): the three MySQL integration tests in
`server/test/integration/reports-leads.test.js` require `TEST_DATABASE_URL` and skip locally because
`server/.env` does not exist yet. They are configured to run in CI, but CI has **not** executed.

Supporting gates in the same session: `npm run lint` clean, `npm run typecheck` (`tsc --noEmit`)
clean, `npm run build` succeeded (main JS 421.11 kB / gzip 125.48 kB; lazy dashboard chunk 435.43 kB /
gzip 123.66 kB; CSS 29.84 kB / gzip 6.78 kB). OG smoke render: 85,433-byte 1200×630 PNG; fallback
10,175 bytes.

## Server breakdown (117 passing)

| Area | Tests | Covers |
|---|---|---|
| Cost engine | 32 | Baseline input/output/total, multi-line, zero usage, alternatives, caching eligibility, batch eligibility, sequential order, exact no-double-count invariant, Meterline residual, rounding, unknown model, routing ineligibility |
| LLM intake | 33 | Prompt mirror, invalid JSON + repair, strict schema/unknown keys, null unknowns, timeout, missing key, upstream error, budget boundaries, usage repository |
| API shell + validation | 3 + 5 + 4 + 10 + 2 | Health, 404/JSON envelopes, report/lead validation, intake route, OG route |
| Privacy | 3 + 4 | Public report allowlist (planted PII/internal ids), server-rendered page escaping + metadata |
| Leads/email | 4 + 3 | Resend REST plumbing, no-config skip, non-2xx/timeout tolerance, dedupe plumbing |
| Pricing/migration integrity | 5 + 4 | Six-provider source coverage, tier spread, cache/batch flag consistency; migration DDL/FKs/DECIMAL/unique id |
| OG images | 5 | Dynamic PNG dimensions/signature, limited variant, cache keying, fallback |
| DB integration (skipped locally) | 3 | Report persistence + snapshot read, lead dedupe + PII isolation, pricing endpoint |

Client (23): workload form (7), intake page (5), review page (6), dashboard (5).

## Required test matrix (brief §8)

| Requirement | Status |
|---|---|
| Baseline cost calculations | Covered (engine tests) |
| Input/output token calculations | Covered |
| Multiple workloads | Covered |
| Zero usage | Covered |
| Model alternatives | Covered |
| Caching eligibility | Covered |
| Batch eligibility | Covered |
| Sequential optimization | Covered |
| No double-counting | Covered with exact integer equality (no tolerance) |
| Meterline discount | Covered |
| Invalid LLM JSON | Covered (repair + final failure) |
| LLM schema validation | Covered |
| Missing inferred fields | Covered (nulls accepted, never invented) |
| Timeout fallback | Covered (timeout error mapping; UI fallback tested) |
| Public report privacy | Covered (allowlist + planted PII fixture) |
| API input validation | Covered (reports/leads/intake/OG) |
| ≥ 8 tests; ≥ 5 engine; ≥ 2 LLM | Exceeded: 156 total, 32 engine, 33 LLM |

## Not yet measured

- MySQL integration tests locally (blocked on owner `.env`); CI run (workflow exists, never executed).
- Lighthouse scores, responsive/a11y manual audits — Day 6.
- Coverage percentages are deliberately not claimed.

## Notes

- All numbers above come from real runs in this session; no test is reported passing without a run.
- A full security scan was not completed by the pre-commit hook; this document does not claim one.
