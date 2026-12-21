# Retrospective

Status: written from the actual repository history and audit evidence on 2026-12-20. The original
assignment's five exact retrospective questions are **not present in the repository**. The owner
should verify these five reflection prompts against the original brief; no exact wording is invented
here. The answers below are grouped into five themes and reflect real events only.

## 1. What went well

- **Deterministic cost core.** The cost engine is pure, modular JavaScript using integer nano-USD
  arithmetic; lever contributions telescope exactly to `baseline - optimized`, with 31+ focused cost
  tests covering baseline, eligibility, caching/batch disjointness, routing/downgrade, thresholds,
  options, ceilings, and zero-usage edge cases.
- **Safety-first AI intake.** The LLM is limited to plain-English extraction: strict Zod schema,
  nullable unknowns, inferred-field provenance, mandatory review, one budget-controlled repair, 20 s
  attempt / 25 s overall deadlines, server-only key, IP rate limits, and fail-closed budget checks.
- **Privacy and honesty by construction.** Public reports use an allowlist projection, escape all
  dynamic HTML, serve a strict CSP, expose OG/Twitter metadata and a real 1200×630 image, and treat
  Meterline's 20% as a labeled configurable assumption everywhere.
- **Local proof instead of claims.** Integration tests ran against a dedicated MySQL schema; a real
  headless browser reload check verified draft persistence; local Lighthouse runs reached 96/100/100
  on both landing and New Analysis pages after performance work.

## 2. What went poorly

- **Compressed schedule vs assignment cadence.** Work was intentionally compressed into four
  calendar days (Dec 16, 17, 19, 20), so the assignment's five distinct commit days are not met.
  Several early commit subjects are not Conventional Commits. This is documented, not rewritten.
- **Documentation tracking broke.** A cleanup commit deleted 18 docs and the next commit added
  `docs` to `.gitignore`; meanwhile the required root-level filenames were absent. The final audit
  restored tracking and created the root docs, but they remain uncommitted pending owner approval.
- **Missing external evidence.** Three genuine customer interviews, production deployment/live
  Lighthouse, GitHub Actions execution, live Resend email, and a live LLM call were not available in
  the audit environment.
- **A Vite proxy prefix bug slipped through.** `/r` matched `/report/...` and `/review`, so direct
  report URLs failed in dev/preview until the browser/screenshot check exposed it.

## 3. Bugs found and how

- **Draft loss on quick unload** — unit test + real Chrome reload test: fixed by flushing the
  debounced draft on unmount/pagehide/beforeunload (`NewAnalysisPage.jsx`).
- **Hard-coded 20% disclaimer on server-rendered reports** — public-page test failed for 15%/0%
  scenarios: fixed to use the sanitized report disclaimer and conditional UI copy.
- **LLM usage omission could bypass budget accounting** — code review + tests: fixed with conservative
  usage estimation and logging; also enforced the $5/day hard ceiling in env/service and
  fail-closed token-pricing validation.
- **Share links pointed at the SPA route, not the OG page** — fixed with `reportLinks.js` canonical
  `/r/:publicId` share URL plus secondary interactive link.
- **Low contrast tokens / heading order / missing favicon** — found via Lighthouse and code review:
  tokens darkened, headings corrected to h2, favicon added; accessibility became 100 on tested pages.
- **Oversized bundle** — 703 kB main JS: route splitting + shared enums subpath + native selects on
  the manual form reduced it to 461 kB (no Vite warning) while keeping both primary pages at 96
  Performance locally.
- **Proxy prefix collision** — fixed `/r` → `/r/`; verified via curl and screenshots.
- **Admin pricing inconsistency** — cached-input price with `supportsCaching: false` was accepted;
  validation + test added.

## 4. Scope decisions

- **Single-instance MVP:** in-memory rate limits and an in-process budget lock are documented as
  single-instance guarantees; a shared atomic store is proposed for multi-instance operation but was
  not added to avoid out-of-scope infrastructure. No weakening of the $5/day cap.
- **No gateway/credentials/real traffic changes:** TokenPilot analyzes; it never asks for provider
  keys or modifies production traffic. Future gateway/observability work is separated in
  [TOKENPILOT_FUTURE_ROADMAP.md](./docs/TOKENPILOT_FUTURE_ROADMAP.md).
- **Modelling boundaries:** cache-write premiums, cache storage/TTL misses, off-peak discounts,
  regional surcharges, long-context uplifts, and batch+caching stacking are intentionally not
  modeled and disclosed. Routing/downgrade are price/tier heuristics, not benchmark claims.
- **Documentation preservation:** legacy docs under `docs/` were kept; root-level files are the
  canonical submission documents with exact required filenames.
- **No destructive Git operations:** no amend/rebase/force-push/date rewriting; no commits or pushes
  were made in this audit because owner approval is required.

## 5. What I would do differently

- Put required docs at the exact root filenames from day one and add a CI/doc-presence check.
- Never ignore `docs/` in `.gitignore`; verify `git ls-files` after documentation commits.
- Run Lighthouse and a real browser smoke check earlier (e.g., on Day 2) so proxy/bundle/contrast
  issues surface before the final day.
- Conduct customer interviews and prepare deployment accounts in parallel with engineering, rather
  than leaving both as end-of-project blockers.
- Keep commits aligned to real calendar days and Conventional Commits even when parallel work happens.
- Add automated browser tests (reload persistence, share metadata, expired link) to CI.

## Honest status of assignment requirements

- Implemented and locally verified: six core features, deterministic engine, AI intake + budget,
  lead capture, privacy-safe shareable reports + OG image, MySQL migrations/integration, CI workflow
  config, test suite, local Lighthouse targets on primary pages.
- Missing / external: three real customer interviews, deployed URLs + live Lighthouse, GitHub Actions
  execution, live Resend/LLM calls, five distinct commit days, committed/pushed final docs and repairs.
- Full evidence and blockers: [SUBMISSION_AUDIT_REPORT.md](./docs/SUBMISSION_AUDIT_REPORT.md),
  [SUBMISSION_READINESS.md](./docs/SUBMISSION_READINESS.md),
  [SUBMISSION_EVIDENCE.md](./docs/SUBMISSION_EVIDENCE.md).
