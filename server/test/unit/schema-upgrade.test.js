import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(
  here,
  '../../prisma/migrations/20261220000000_pricing_intelligence_and_router/migration.sql',
);
const schemaPath = path.resolve(here, '../../prisma/schema.prisma');

describe('pricing intelligence and router migration', () => {
  const sql = readFileSync(migrationPath, 'utf8');
  const schema = readFileSync(schemaPath, 'utf8');

  it('adds report lifecycle columns additively', () => {
    expect(sql).toContain('ADD COLUMN `expires_at` DATETIME(3) NULL');
    expect(sql).toContain('ADD COLUMN `revoked_at` DATETIME(3) NULL');
    expect(schema).toContain('expiresAt');
    expect(schema).toContain('revokedAt');
  });

  it('adds price verification with a safe default', () => {
    expect(sql).toContain('ADD COLUMN `is_verified` BOOLEAN NOT NULL DEFAULT false');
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
      expect(sql).toMatch(new RegExp(`ADD COLUMN \`${column}\``));
    }
    expect(schema).toContain('supportsStreaming');
    expect(schema).toContain('supportsTools');
    expect(schema).toContain('supportsStructuredOutput');
    expect(schema).toContain('inputModalities');
    expect(schema).toContain('outputModalities');
  });

  it('does not contain destructive statements', () => {
    expect(sql).not.toMatch(/\b(DROP|TRUNCATE|DELETE)\b/i);
  });
});
