import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(
  here,
  '../../prisma/migrations/20261216000000_init/migration.sql',
);

describe('initial Prisma migration', () => {
  const sql = readFileSync(migrationPath, 'utf8');

  it('creates all six required tables', () => {
    for (const table of [
      'reports',
      'workload_lines',
      'leads',
      'llm_usage',
      'price_versions',
      'model_tiers',
    ]) {
      expect(sql).toContain(`CREATE TABLE \`${table}\``);
    }
  });

  it('uses DECIMAL money columns and InnoDB-compatible charset', () => {
    expect(sql).toContain('`baseline_monthly_cost` DECIMAL(12, 6)');
    expect(sql).toContain('`estimated_cost_usd` DECIMAL(12, 6)');
    expect(sql).toContain('utf8mb4');
  });

  it('defines foreign keys with cascade and null-out semantics', () => {
    expect(sql).toContain(
      'FOREIGN KEY (`report_id`) REFERENCES `reports`(`id`) ON DELETE CASCADE',
    );
    expect(sql).toContain(
      'FOREIGN KEY (`report_id`) REFERENCES `reports`(`id`) ON DELETE SET NULL',
    );
  });

  it('makes public report ids unique and indexed', () => {
    expect(sql).toContain('UNIQUE INDEX `reports_public_id_key`(`public_id`)');
  });
});
