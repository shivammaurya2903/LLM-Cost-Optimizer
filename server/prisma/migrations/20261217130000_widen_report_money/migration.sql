-- Widen report money columns so valid high-volume workloads can be stored.
-- DECIMAL(12,6) capped monthly values at $999,999.999999 while the API allows
-- much larger token volumes; a valid report could therefore fail at insert time.
--
-- PostgreSQL conversion: column type changes use ALTER COLUMN ... SET DATA TYPE.
-- Safe, non-destructive: existing numeric values are preserved exactly.
-- Rollback (only if every stored value fits the narrower range):
--   ALTER TABLE "reports"
--     ALTER COLUMN "baseline_monthly_cost"  TYPE DECIMAL(16,6) /* or original 12,6 */,
--     ALTER COLUMN "optimized_monthly_cost" TYPE DECIMAL(16,6),
--     ALTER COLUMN "monthly_savings"        TYPE DECIMAL(16,6),
--     ALTER COLUMN "annual_savings"         TYPE DECIMAL(16,6);

-- AlterTable
ALTER TABLE "reports"
  ALTER COLUMN "baseline_monthly_cost" SET DATA TYPE DECIMAL(18,6),
  ALTER COLUMN "optimized_monthly_cost" SET DATA TYPE DECIMAL(18,6),
  ALTER COLUMN "monthly_savings" SET DATA TYPE DECIMAL(18,6),
  ALTER COLUMN "annual_savings" SET DATA TYPE DECIMAL(18,6);
