-- CreateTable
CREATE TABLE `reports` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `public_id` VARCHAR(32) NOT NULL,
    `intake_source` ENUM('manual', 'llm_confirmed') NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'USD',
    `baseline_monthly_cost` DECIMAL(12, 6) NOT NULL,
    `optimized_monthly_cost` DECIMAL(12, 6) NOT NULL,
    `monthly_savings` DECIMAL(12, 6) NOT NULL,
    `annual_savings` DECIMAL(12, 6) NOT NULL,
    `savings_percentage` DECIMAL(7, 4) NOT NULL,
    `meterline_discount_percent` DECIMAL(5, 2) NOT NULL DEFAULT 20,
    `pricing_snapshot` JSON NOT NULL,
    `results_snapshot` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `reports_public_id_key`(`public_id`),
    INDEX `reports_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `workload_lines` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `report_id` BIGINT NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `provider` VARCHAR(32) NOT NULL,
    `model_id` VARCHAR(64) NOT NULL,
    `requests_per_month` INTEGER NOT NULL,
    `input_tokens_per_request` INTEGER NOT NULL,
    `output_tokens_per_request` INTEGER NOT NULL,
    `task_type` VARCHAR(32) NOT NULL,
    `quality_requirement` VARCHAR(32) NOT NULL,
    `repeated_prefix_share` DECIMAL(5, 4) NOT NULL,
    `batch_eligible_share` DECIMAL(5, 4) NOT NULL,
    `source` ENUM('manual', 'llm_confirmed') NOT NULL DEFAULT 'manual',
    `inferred_fields` JSON NULL,
    `confidence` DECIMAL(4, 3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `workload_lines_report_id_idx`(`report_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leads` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `report_id` BIGINT NULL,
    `email` VARCHAR(254) NOT NULL,
    `company` VARCHAR(200) NULL,
    `role` VARCHAR(100) NULL,
    `monthly_spend_band` VARCHAR(32) NULL,
    `source` ENUM('landing', 'dashboard', 'public_report', 'price_alerts') NOT NULL DEFAULT 'dashboard',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `leads_report_id_idx`(`report_id`),
    INDEX `leads_created_at_idx`(`created_at`),
    UNIQUE INDEX `leads_email_report_id_key`(`email`, `report_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `llm_usage` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `usage_date` DATE NOT NULL,
    `provider` VARCHAR(32) NOT NULL,
    `model` VARCHAR(64) NOT NULL,
    `input_tokens` INTEGER NOT NULL,
    `output_tokens` INTEGER NOT NULL,
    `estimated_cost_usd` DECIMAL(12, 6) NOT NULL,
    `endpoint` VARCHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `llm_usage_usage_date_idx`(`usage_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_versions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(32) NOT NULL,
    `model_id` VARCHAR(64) NOT NULL,
    `display_name` VARCHAR(120) NOT NULL,
    `input_usd_per_1m` DECIMAL(12, 6) NOT NULL,
    `output_usd_per_1m` DECIMAL(12, 6) NOT NULL,
    `cached_input_usd_per_1m` DECIMAL(12, 6) NULL,
    `batch_discount_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0,
    `supports_caching` BOOLEAN NOT NULL DEFAULT false,
    `supports_batch` BOOLEAN NOT NULL DEFAULT false,
    `pricing_unit` VARCHAR(32) NOT NULL DEFAULT 'per_1m_tokens',
    `source_url` VARCHAR(500) NOT NULL,
    `date_checked` DATE NOT NULL,
    `effective_date` DATE NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `price_versions_provider_model_id_is_active_idx`(`provider`, `model_id`, `is_active`),
    INDEX `price_versions_is_active_provider_idx`(`is_active`, `provider`),
    UNIQUE INDEX `price_versions_provider_model_id_date_checked_key`(`provider`, `model_id`, `date_checked`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `model_tiers` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(32) NOT NULL,
    `model_id` VARCHAR(64) NOT NULL,
    `display_name` VARCHAR(120) NOT NULL,
    `tier` VARCHAR(16) NOT NULL,
    `context_window` INTEGER NULL,
    `quality_notes` TEXT NULL,
    `evidence_url` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `model_tiers_tier_idx`(`tier`),
    UNIQUE INDEX `model_tiers_provider_model_id_key`(`provider`, `model_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `workload_lines` ADD CONSTRAINT `workload_lines_report_id_fkey` FOREIGN KEY (`report_id`) REFERENCES `reports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_report_id_fkey` FOREIGN KEY (`report_id`) REFERENCES `reports`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

