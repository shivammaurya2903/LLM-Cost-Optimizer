# Tests

Recorded only from executed runs. Commands are run from the repository root unless noted.

## Latest full run — 2026-12-16

| Command | Suite | Result |
|---|---|---|
| `npm run test -w shared` | Shared Zod contracts | **16 passed** |
| `npm test -w server` | Server API shell + catalogue invariants + migration SQL | **12 passed** (3 API, 5 catalogue, 4 schema) |
| `npm run test -w client` | React Testing Library workload form | **7 passed** |
| **Total** | | **35 passed** |

Supporting gates in the same session: `npm run lint` clean, `npm run typecheck` clean,
`npm run build` succeeded (Vite 8, 134 modules; JS 391.00 kB / gzip 119.39 kB).

### What is actually covered

- Shared: valid workload line; share bounds; integer/negative rejection; unknown fields rejected;
  provider/task enums; multi-line limits; intake length bounds; email normalization/validation;
  spend-band enum; intake draft allows `null` unknowns and rejects invented extra keys.
- Server: health 200 without DB; 404 envelope; malformed JSON → 400 envelope; catalogue covers all six
  providers with matching official source URLs; unique model ids; tier spread; hosted open-weight
  present; cache/batch capability flags consistent with prices; migration SQL contains six tables,
  DECIMAL columns, FK cascade/set-null rules, unique public id.
- Client: one default line; model auto-fill once catalogue loads; add/remove lines; percentage-range
  error blocks submission with no network call; draft persists across remount; corrupt draft ignored;
  valid submission maps percent shares to fractions and navigates to the created report; catalogue
  error state disables submit and offers retry.

## Required test matrix vs current status

| Requirement (brief §8) | Status |
|---|---|
| Baseline cost calculations | Pending (cost engine, next) |
| Input/output token calculations | Pending (engine unit tests will cover) |
| Multiple workloads | Pending |
| Zero usage | Pending |
| Model alternatives | Pending |
| Caching eligibility | Pending |
| Batch eligibility | Pending |
| Sequential optimization | Pending |
| No double-counting (contributions sum) | Pending |
| Meterline discount | Pending |
| Invalid LLM JSON | Pending |
| LLM schema validation | Pending |
| Missing inferred fields | Pending |
| Timeout fallback | Pending |
| Public report privacy | Pending |
| API input validation | Partially: shell 404/JSON; report/lead validation pending |
| ≥ 8 tests total; ≥ 5 engine; ≥ 2 LLM | Total already 35; engine and LLM counts pending |

## Notes

- All numbers above come from real runs in this session; no coverage percentages are claimed.
- Integration tests that require MySQL will be gated on `TEST_DATABASE_URL` locally and always run in
  CI once the workflow exists.
- A full security scan was not completed by the pre-commit hook; this document does not claim one.
