import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(
  here,
  '../../prisma/migrations/20261220000000_pricing_intelligence_and_router/migration.sql',
);
const widenPath = path.resolve(
  here,
  '../../prisma/migrations/20261217130000_widen_report_money/migration.sql',
);
const schemaPath = path.resolve(here, '../../prisma/schema.prisma');

describe('pricing intelligence and router migration (PostgreSQL)', () => {
  const sql = readFileSync(migrationPath, 'utf8');
  const widenSql = readFileSync(widenPath, 'utf8');
  const schema = readFileSync(schemaPath, 'utf8');

  it('adds report lifecycle columns additively', () => {
    expect(sql).toContain('ADD COLUMN "expires_at" TIMESTAMP(3)');
    expect(sql).toContain('ADD COLUMN "revoked_at" TIMESTAMP(3)');
    expect(schema).toContain('expiresAt');
    expect(schema).toContain('revokedAt');
  });

  it('adds price verification with a safe default', () => {
    expect(sql).toContain('ADD COLUMN "is_verified" BOOLEAN NOT NULL DEFAULT false');
    expect(schema).toContain('isVerified');
  });

  it('adds nullable model capability metadata for routing without inventing values', () => {
    for (const column of [
      'supports_streaming',
      'supports_tools',
      'supports_structured_output',
      'input_modalities',
      'output_modalities',
      'max_output_tokens',
    ]) {
      expect(sql).toMatch(new RegExp(`ADD COLUMN "${column}"`));
    }
    expect(schema).toContain('supportsStreaming');
    expect(schema).toContain('supportsTools');
    expect(schema).toContain('supportsStructuredOutput');
    expect(schema).toContain('inputModalities');
    expect(schema).toContain('outputModalities');
  });

  it('widens report money columns using PostgreSQL ALTER COLUMN TYPE', () => {
    expect(widenSql).toContain(
      'ALTER COLUMN "baseline_monthly_cost" SET DATA TYPE DECIMAL(18,6)',
    );
    expect(widenSql).toContain('ALTER COLUMN "annual_savings" SET DATA TYPE DECIMAL(18,6)');
    expect(widenSql).not.toMatch(/\bMODIFY\b/i);
  });

  it('contains no destructive statements or MySQL-specific syntax', () => {
    expect(sql).not.toMatch(/\b(DROP|TRUNCATE|DELETE)\b/i);
    expect(`${sql}\n${widenSql}`).not.toContain('`');
    expect(`${sql}\n${widenSql}`).not.toMatch(/\bDATETIME\b/i);
  });
});
