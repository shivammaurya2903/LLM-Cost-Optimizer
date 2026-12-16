# Database

Engine: **MySQL 8+**. ORM: **Prisma 6.19.3** (pinned; see ADR-003 note below). All access goes
through Prisma — no string-built SQL in application code. Monetary columns use `DECIMAL`.

## Status

| Item | Status |
|---|---|
| `server/prisma/schema.prisma` | Written (six models, enums, FKs, indexes) |
| Initial migration SQL | Generated from the schema and committed (`prisma/migrations/20261216000000_init`) |
| Migration applied to local MySQL | **Pending owner `server/.env`** (MySQL is running on :3306, credentials not available to the agent) |
| Seed | Written and unit-checked for structural invariants; **not yet executed** (same reason) |
| Transactions | Report + workload lines persist through `prisma.$transaction` (implemented) |
| Integration tests | Written and gated on `TEST_DATABASE_URL`; **3 skipped locally** (no test DB). CI is configured to migrate + seed + run them, but CI has not executed yet. |

## Tables

### `reports`
One row per generated report. Internal `BIGINT` id is never exposed; `public_id` (CHAR(22) random,
unique) is the shareable capability token.

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT PK AI | internal only |
| `public_id` | VARCHAR(32) UNIQUE | base64url of 16 random bytes |
| `intake_source` | ENUM(manual, llm_confirmed) | provenance of the workload |
| `currency` | CHAR(3) default USD | |
| `baseline_monthly_cost`, `optimized_monthly_cost`, `monthly_savings`, `annual_savings` | DECIMAL(12,6) | computed server-side |
| `savings_percentage` | DECIMAL(7,4) | |
| `meterline_discount_percent` | DECIMAL(5,2) default 20 | labeled assignment assumption |
| `pricing_snapshot` | JSON | model ids + prices + dates used |
| `results_snapshot` | JSON | per-line results, lever contributions, recommendations |
| `created_at`, `updated_at` | DATETIME(3) | |

Indexes: PK, unique `public_id`, `created_at`.

### `workload_lines`
Structured workload input, one row per line, cascade-deleted with its report.

Key columns: `report_id` FK, `sort_order`, `provider`, `model_id`, `requests_per_month`,
`input_tokens_per_request`, `output_tokens_per_request`, `task_type`, `quality_requirement`,
`repeated_prefix_share` DECIMAL(5,4), `batch_eligible_share` DECIMAL(5,4), `source` enum,
`inferred_fields` JSON NULL, `confidence` DECIMAL(4,3) NULL. Index on `report_id`.

### `leads`
PII lives **only** here; public report queries never join this table.

`id`, `report_id` FK NULL (SET NULL on report deletion), `email` VARCHAR(254), `company`, `role`,
`monthly_spend_band`, `source` enum, `created_at`. Unique `(email, report_id)` plus app-level dedupe
(MySQL allows multiple NULL report ids under a composite unique). No IP columns anywhere.

### `llm_usage`
Daily LLM accounting for the $5 cap.

`usage_date` DATE (indexed), `provider`, `model`, `input_tokens`, `output_tokens`,
`estimated_cost_usd` DECIMAL(12,6), `endpoint`, `created_at`.

### `price_versions`
Dated, auditable price snapshots.

`provider`, `model_id`, `display_name`, `input_usd_per_1m`, `output_usd_per_1m`,
`cached_input_usd_per_1m` NULL, `batch_discount_percent`, `supports_caching`, `supports_batch`,
`pricing_unit` default `per_1m_tokens`, `source_url`, `date_checked` DATE, `effective_date` NULL,
`is_active`, `created_at`. Unique `(provider, model_id, date_checked)`; indexes on
`(provider, model_id, is_active)` and `(is_active, provider)`.

### `model_tiers`
Catalogue metadata and tier judgments.

`provider`, `model_id` (unique together), `display_name`, `tier` (flagship/mid/small),
`context_window` NULL, `quality_notes`, `evidence_url`, `created_at`. Index on `tier`.

## Money handling

- Prices stored as USD per 1M tokens with up to 6 decimals.
- The engine computes internally in integer nano-USD (ADR-006); components are rounded once each,
  then summed exactly. Stored values are DECIMAL(12,6).
- Reports persist the computed snapshot, so shared links do not drift when prices change.

## Seed policy

`server/prisma/seed.js` seeds **only** documented model metadata and dated price snapshots from
`server/prisma/catalogue.js`. It never inserts demo reports, leads, or usage. It refuses to run if a
catalogue entry's source URL does not match the provider's documented URL. The seed is idempotent
(upserts on unique keys) and deactivates older snapshots.

## Local setup (owner action required)

1. Create a dedicated MySQL user and databases `tokenpilot` and `tokenpilot_test`.
2. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL` / `TEST_DATABASE_URL`.
3. Run:
   ```bash
   npm run db:generate
   npm run db:migrate   # prisma migrate dev
   npm run db:seed
   ```
4. Verify with `npx prisma studio` or any MySQL client.

## Prisma version note (ADR-003 addendum)

Prisma 6.19.3 is pinned deliberately: it uses the classic `prisma-client-js` generator that this
project's migrations and ESM server are built around. The registry's `latest` line at bootstrap was a
Prisma 8 release candidate with driver-adapter/ESM changes that would add risk without product value
for this MVP. Upgrading is a deliberate future task, not an oversight.
