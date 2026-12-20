-- Initial PostgreSQL schema (PostgreSQL 14+ / Render managed PostgreSQL).
-- Converted from the original MySQL init migration: BIGSERIAL primary keys,
-- native PostgreSQL enum types, JSONB snapshots, TIMESTAMP(3) columns, and
-- quoted lowercase identifiers via Prisma @@map/@map.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "IntakeSource" AS ENUM ('manual', 'llm_confirmed');

-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('landing', 'dashboard', 'public_report', 'price_alerts');

-- CreateTable
CREATE TABLE "reports" (
    "id" BIGSERIAL NOT NULL,
    "public_id" VARCHAR(32) NOT NULL,
    "intake_source" "IntakeSource" NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "baseline_monthly_cost" DECIMAL(12,6) NOT NULL,
    "optimized_monthly_cost" DECIMAL(12,6) NOT NULL,
    "monthly_savings" DECIMAL(12,6) NOT NULL,
    "annual_savings" DECIMAL(12,6) NOT NULL,
    "savings_percentage" DECIMAL(7,4) NOT NULL,
    "meterline_discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 20,
    "pricing_snapshot" JSONB NOT NULL,
    "results_snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workload_lines" (
    "id" BIGSERIAL NOT NULL,
    "report_id" BIGINT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "model_id" VARCHAR(64) NOT NULL,
    "requests_per_month" INTEGER NOT NULL,
    "input_tokens_per_request" INTEGER NOT NULL,
    "output_tokens_per_request" INTEGER NOT NULL,
    "task_type" VARCHAR(32) NOT NULL,
    "quality_requirement" VARCHAR(32) NOT NULL,
    "repeated_prefix_share" DECIMAL(5,4) NOT NULL,
    "batch_eligible_share" DECIMAL(5,4) NOT NULL,
    "source" "IntakeSource" NOT NULL DEFAULT 'manual',
    "inferred_fields" JSONB,
    "confidence" DECIMAL(4,3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workload_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" BIGSERIAL NOT NULL,
    "report_id" BIGINT,
    "email" VARCHAR(254) NOT NULL,
    "company" VARCHAR(200),
    "role" VARCHAR(100),
    "monthly_spend_band" VARCHAR(32),
    "source" "LeadSource" NOT NULL DEFAULT 'dashboard',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "llm_usage" (
    "id" BIGSERIAL NOT NULL,
    "usage_date" DATE NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "model" VARCHAR(64) NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "estimated_cost_usd" DECIMAL(12,6) NOT NULL,
    "endpoint" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "llm_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_versions" (
    "id" BIGSERIAL NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "model_id" VARCHAR(64) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "input_usd_per_1m" DECIMAL(12,6) NOT NULL,
    "output_usd_per_1m" DECIMAL(12,6) NOT NULL,
    "cached_input_usd_per_1m" DECIMAL(12,6),
    "batch_discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "supports_caching" BOOLEAN NOT NULL DEFAULT false,
    "supports_batch" BOOLEAN NOT NULL DEFAULT false,
    "pricing_unit" VARCHAR(32) NOT NULL DEFAULT 'per_1m_tokens',
    "source_url" VARCHAR(500) NOT NULL,
    "date_checked" DATE NOT NULL,
    "effective_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "model_tiers" (
    "id" BIGSERIAL NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "model_id" VARCHAR(64) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "tier" VARCHAR(16) NOT NULL,
    "context_window" INTEGER,
    "quality_notes" TEXT,
    "evidence_url" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "model_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reports_public_id_key" ON "reports"("public_id");

-- CreateIndex
CREATE INDEX "reports_created_at_idx" ON "reports"("created_at");

-- CreateIndex
CREATE INDEX "workload_lines_report_id_idx" ON "workload_lines"("report_id");

-- CreateIndex
CREATE INDEX "leads_report_id_idx" ON "leads"("report_id");

-- CreateIndex
CREATE INDEX "leads_created_at_idx" ON "leads"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "leads_email_report_id_key" ON "leads"("email", "report_id");

-- CreateIndex
CREATE INDEX "llm_usage_usage_date_idx" ON "llm_usage"("usage_date");

-- CreateIndex
CREATE INDEX "price_versions_provider_model_id_is_active_idx" ON "price_versions"("provider", "model_id", "is_active");

-- CreateIndex
CREATE INDEX "price_versions_is_active_provider_idx" ON "price_versions"("is_active", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "price_versions_provider_model_id_date_checked_key" ON "price_versions"("provider", "model_id", "date_checked");

-- CreateIndex
CREATE INDEX "model_tiers_tier_idx" ON "model_tiers"("tier");

-- CreateIndex
CREATE UNIQUE INDEX "model_tiers_provider_model_id_key" ON "model_tiers"("provider", "model_id");

-- AddForeignKey
ALTER TABLE "workload_lines" ADD CONSTRAINT "workload_lines_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;
