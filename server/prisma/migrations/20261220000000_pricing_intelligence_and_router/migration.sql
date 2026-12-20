-- Pricing provenance/verification, model capability metadata for routing, and
-- public report lifecycle controls (expiry/revocation).
-- Additive and non-destructive: existing rows keep their data and receive safe defaults.

ALTER TABLE `reports`
  ADD COLUMN `expires_at` DATETIME(3) NULL,
  ADD COLUMN `revoked_at` DATETIME(3) NULL;

ALTER TABLE `price_versions`
  ADD COLUMN `is_verified` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `model_tiers`
  ADD COLUMN `supports_streaming` BOOLEAN NULL,
  ADD COLUMN `supports_tools` BOOLEAN NULL,
  ADD COLUMN `supports_structured_output` BOOLEAN NULL,
  ADD COLUMN `input_modalities` VARCHAR(64) NULL,
  ADD COLUMN `output_modalities` VARCHAR(64) NULL,
  ADD COLUMN `max_output_tokens` INTEGER NULL;
