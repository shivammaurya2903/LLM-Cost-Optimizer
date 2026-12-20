import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(
  here,
  '../../prisma/migrations/20261216000000_init/migration.sql',
);
const schemaPath = path.resolve(here, '../../prisma/schema.prisma');

describe('initial Prisma migration (PostgreSQL)', () => {
  const sql = readFileSync(migrationPath, 'utf8');
  const schema = readFileSync(schemaPath, 'utf8');

  it('configures Prisma for PostgreSQL', () => {
    expect(schema).toMatch(/datasource db \{[\s\S]*?provider\s*=\s*"postgresql"/);
    expect(schema).not.toContain('provider = "mysql"');
  });

  it('creates all six required tables with PostgreSQL identifiers', () => {
    for (const table of [
      'reports',
      'workload_lines',
      'leads',
      'llm_usage',
      'price_versions',
      'model_tiers',
    ]) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
    expect(sql).not.toContain('`');
  });

  it('creates native PostgreSQL enum types for intake and lead sources', () => {
    expect(sql).toContain(`CREATE TYPE "IntakeSource" AS ENUM ('manual', 'llm_confirmed')`);
    expect(sql).toContain(
      `CREATE TYPE "LeadSource" AS ENUM ('landing', 'dashboard', 'public_report', 'price_alerts')`,
    );
  });

  it('uses BIGSERIAL keys, JSONB snapshots, and DECIMAL money columns', () => {
    expect(sql).toContain('"id" BIGSERIAL NOT NULL');
    expect(sql).toContain('"pricing_snapshot" JSONB NOT NULL');
    expect(sql).toContain('"results_snapshot" JSONB NOT NULL');
    expect(sql).toContain('"baseline_monthly_cost" DECIMAL(12,6)');
    expect(sql).toContain('"estimated_cost_usd" DECIMAL(12,6)');
  });

  it('defines foreign keys with cascade and null-out semantics', () => {
    expect(sql).toContain(
      'FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE CASCADE',
    );
    expect(sql).toContain(
      'FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE SET NULL',
    );
  });

  it('makes public report ids unique and indexed', () => {
    expect(sql).toContain(
      'CREATE UNIQUE INDEX "reports_public_id_key" ON "reports"("public_id")',
    );
  });

  it('contains no MySQL-only DDL syntax', () => {
    expect(sql).not.toMatch(/\bAUTO_INCREMENT\b/i);
    expect(sql).not.toMatch(/\bENGINE\s*=/i);
    expect(sql).not.toMatch(/\b(CHARSET|COLLATE)\b/i);
    expect(sql).not.toMatch(/\bDATETIME\b/i);
    expect(sql).not.toMatch(/\bMODIFY\b/i);
  });
});
