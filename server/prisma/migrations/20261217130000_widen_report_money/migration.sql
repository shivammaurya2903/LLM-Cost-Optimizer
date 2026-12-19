-- Widen report money columns so valid high-volume workloads can be stored.
-- DECIMAL(12,6) capped monthly values at $999,999.999999 while the API allows
-- much larger token volumes; a valid report could therefore fail at insert time.
--
-- Safe, non-destructive: existing values are preserved exactly.
-- Rollback (only if every stored value fits the narrower range):
--   ALTER TABLE `reports`
--     MODIFY `baseline_monthly_cost`  DECIMAL(12,6) NOT NULL,
--     MODIFY `optimized_monthly_cost` DECIMAL(12,6) NOT NULL,
--     MODIFY `monthly_savings`        DECIMAL(12,6) NOT NULL,
--     MODIFY `annual_savings`         DECIMAL(12,6) NOT NULL;

ALTER TABLE `reports`
  MODIFY `baseline_monthly_cost`  DECIMAL(18, 6) NOT NULL,
  MODIFY `optimized_monthly_cost` DECIMAL(18, 6) NOT NULL,
  MODIFY `monthly_savings`        DECIMAL(18, 6) NOT NULL,
  MODIFY `annual_savings`         DECIMAL(18, 6) NOT NULL;
