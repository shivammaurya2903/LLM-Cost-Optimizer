-- Pricing provenance/verification, model capability metadata for routing, and
-- public report lifecycle controls (expiry/revocation).
-- PostgreSQL conversion: quoted identifiers, TIMESTAMP(3) columns, standard
-- ADD COLUMN clauses. Additive and non-destructive: existing rows keep their
-- data and receive safe defaults.

-- AlterTable
ALTER TABLE "reports"
  ADD COLUMN "expires_at" TIMESTAMP(3),
  ADD COLUMN "revoked_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "price_versions"
  ADD COLUMN "is_verified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "model_tiers"
  ADD COLUMN "input_modalities" VARCHAR(64),
  ADD COLUMN "max_output_tokens" INTEGER,
  ADD COLUMN "output_modalities" VARCHAR(64),
  ADD COLUMN "supports_streaming" BOOLEAN,
  ADD COLUMN "supports_structured_output" BOOLEAN,
  ADD COLUMN "supports_tools" BOOLEAN;
