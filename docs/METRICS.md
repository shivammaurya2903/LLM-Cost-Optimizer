# Metrics

Status: **definitions + instrumentation status; no client analytics SDK is installed and no
business values have been measured yet.** Do not record numbers without a measurement date, method
and source. Actual measurement belongs in [SUBMISSION_EVIDENCE.md](./docs/SUBMISSION_EVIDENCE.md)
and future operational dashboards.

## North-star candidate

**Reports that lead to a conversation about reducing spend.** Raw page views are not the goal; a
report matters when someone acts on it (shares it, downloads/prints it, requests follow-up, or talks
to Meterline).

## Required metric definitions and status

Status values: **Tracked (server/DB)** = data already persisted/logged and queryable;
**Tracked (local only)** = exists only in the user's browser, not aggregateable server-side;
**Proposed** = definition ready, needs instrumentation.

| # | Metric | Definition / formula | Source / instrumentation | Status |
|---|---|---|---|---|
| 1 | **Workload analysis started** | Count of sessions where a user begins manual entry (first workload field edit) or submits plain-English intake | Client event `workload_started` / `intake_started`; currently no analytics SDK → proposed client beacon or server intake log (intake request itself is logged as `POST /api/intake` without text) | **Proposed** (intake requests are indirectly visible in server logs; manual starts are not tracked) |
| 2 | **Workload analysis completed** | Count of successfully created reports (`POST /api/reports` → 201) per period; conversion = completed ÷ started | `reports` table (`COUNT(*)`, `created_at`), `intake_source`, server log `http_request` status 201 on `/api/reports` | **Tracked (DB/log)**; started denominator missing until #1 is instrumented |
| 3 | **AI intake success rate** | Successful validated drafts returned ÷ intake requests that passed validation (or ÷ all intake requests, report both); also repair success and validation-failure counts | Server logs currently log status per request (`/api/intake` 200/422/429/502/503/504); no dedicated structured counters for repair vs first-pass success | **Partially tracked (request outcomes in logs)**; add structured counters for first-pass vs repair success |
| 4 | **Manual fallback rate** | Intake failures followed by manual report creation (proxy) OR users choosing manual mode; true fallback requires client funnel events | Proposed client event + `intake_source` in `reports`; current report data can compare `llm_confirmed` vs `manual` reports but not direct fallback path | **Proposed** (manual share of reports is tracked in DB as a proxy) |
| 5 | **Estimated monthly savings** | Distribution/sum of `reports.monthly_savings` (USD) per created report; also median, % high-savings (`thresholds.level='high'` ≥ $1,000), % limited (<$50 or <10%) | `reports.monthly_savings`, `results_snapshot->thresholds` | **Tracked (DB JSON)**; note these are modeled estimates, not realized savings |
| 6 | **Lead capture conversion** | Leads ÷ reports created (or ÷ report dashboard views where lead form shown); also lead-to-qualified-conversation and lead-to-contract from owner follow-up | `leads` table (`COUNT(*)`, `source`, `report_id`, `created_at`); report creation count; Resend notification result only logged on failure/skip | **Tracked (DB)** for leads/reports; qualified/closed conversion is **owner data [TODO]** |
| 7 | **Report sharing rate** | Shared-report views or public-link requests ÷ reports created; optionally copy/share-button clicks | Server logs for `GET /r/:publicId`, `GET /api/reports/:publicId`, `GET /api/reports/:publicId/og.png` (no IP stored) + `Cache-Control`; client copy/share clicks not tracked | **Partially tracked (server logs)**; add deduped publicId view counter if needed (no IP/cookie) |
| 8 | **Returning users** | Users creating/viewing reports in a later session (e.g., 7+ days) ÷ active users; or same-browser history reused | No accounts/auth; local report history is browser-only and not server-visible; no persistent user identifier by privacy design | **Proposed** (privacy-safe first-party cookie/cohort or owner survey; avoid fingerprinting/IP storage) |
| 9 | **API errors** | 5xx responses ÷ total API requests; also 4xx validation vs rate-limit vs upstream breakdown by route | Server structured logs: `http_request` (status, path, requestId, duration) and `request_failed` (5xx with message); request logs are stdout JSON lines | **Tracked (logs)**; needs log aggregation/monitoring to compute over time |
| 10 | **Cost-engine calculation failures** | `COST_RANGE` / `UNKNOWN_MODEL` / `INVALID_LINE` errors returned by report creation ÷ report requests; plus unexpected exceptions in engine | `POST /api/reports` 422/503/500 logs + error handler; no dedicated engine-failure counter metric | **Partially tracked (server logs)**; add structured event field (`engineErrorCode`) for reliable counts |

## Additional operational/cost metrics

| Metric | Definition | Source | Status |
|---|---|---|---|
| Daily LLM spend vs $5 cap | Sum `llm_usage.estimated_cost_usd` for current UTC date; alert near $5 and on `BUDGET_CHECK_FAILED` | `llm_usage` table; budget service logs | **Tracked (DB)** |
| Intake usage estimation events | Count `llm_usage_missing_estimated` warnings | Server logs | **Tracked (logs)** |
| Lead email delivery rate | Sent success vs skipped/failed | `emailService` logs `lead_email_skipped`/`lead_email_failed` (no success log currently; function returns `{sent:true}`) | **Partially tracked**; add success log/metric |
| Rate-limited requests | 429 responses by route | `http_request` logs | **Tracked (logs)** |
| Pricing freshness | Fresh/stale/unknown counts, verified count | `GET /api/pricing` response and `price_versions` | **Tracked (API)** |
| Public report lifecycle | Revoked/expired reports; 410 responses | `reports.revoked_at`/`expires_at`; logs for 410 | **Tracked (DB/logs)** |
| Report sharing preview health | OG PNG 200 vs fallback/non-200 | `GET .../og.png` logs + `og_image_render_failed` warnings | **Tracked (logs)** |

## Event definitions for proposed client instrumentation

If analytics is added later, keep it aggregate-only (no IP storage, no raw prompts, no email in
third-party tools):

- `landing_view` — landing page rendered (aggregate only).
- `workload_started` — first manual field edit or first plain-English textarea edit.
- `intake_submitted` / `intake_succeeded` / `intake_failed` with error code (no text).
- `review_confirmed` — review screen confirmed into report creation.
- `report_created` — `POST /api/reports` 201 (already DB).
- `report_shared_copy` / `report_shared_open` — client click or public route request (dedupe by
  publicId, no IP).
- `lead_form_view` / `lead_submitted` (server DB already; client conversion view needed).
- `meterline_cta_click` — high-savings CTA click.
- `price_alert_cta_click` — limited-savings CTA click.

## Privacy rules

- Aggregate counts only; no IP addresses stored, no third-party session replay, no raw workload
  descriptions or prompts in analytics, no email sent to analytics vendors.
- Local-only data (draft, report history) must not be silently uploaded; any future telemetry needs
  explicit disclosure and should be minimal.
- Public report endpoints must not persist viewer identity to compute sharing metrics.

## Actuals

| Metric | Value | Measured on | Method |
|---|---|---|---|
| Business/funnel metrics (reports, leads, conversions, savings, returning users) | *Not measured — no deployment/traffic yet* | — | Populate after deployment; do not fabricate |
| Technical gates (tests/build/Lighthouse) | See [TESTS.md](./TESTS.md) and [SUBMISSION_EVIDENCE.md](./docs/SUBMISSION_EVIDENCE.md) | 2026-12-20 | Executed commands/local runs |

## Instrumentation backlog (prioritized)

1. Add structured counters for intake first-pass/repair/failure and engine error codes in server logs.
2. Choose privacy-safe aggregate analytics (or server-derived log metrics) for started/completed
   funnel and share clicks; document in privacy notice.
3. Add success log for lead email send (without PII) so delivery rate is measurable.
4. After deployment, create a dated actuals table here from real DB/log exports; keep modeled
   savings explicitly separate from realized/invoice-verified savings.
