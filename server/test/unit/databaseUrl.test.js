import { describe, expect, it } from 'vitest';

import {
  assertPostgresUrl,
  isPostgresUrl,
  shouldUseDatabaseSsl,
  toPgPoolConfig,
  withProductionSsl,
} from '../../src/lib/databaseUrl.js';

describe('PostgreSQL database URL helpers', () => {
  it('accepts postgres:// and postgresql:// URLs only', () => {
    expect(isPostgresUrl('postgresql://user:pass@localhost:5432/tokenpilot')).toBe(true);
    expect(isPostgresUrl('postgres://user:pass@localhost:5432/tokenpilot')).toBe(true);
    expect(isPostgresUrl('mysql://user:pass@localhost:3306/tokenpilot')).toBe(false);
    expect(isPostgresUrl('')).toBe(false);
    expect(isPostgresUrl('not a url')).toBe(false);
    expect(() => assertPostgresUrl('mysql://user:pass@localhost:3306/db')).toThrow(
      /postgresql:\/\//i,
    );
  });

  it('adds sslmode=require for production/Render URLs without overriding stronger modes', () => {
    const base = 'postgresql://user:pass@db.example.com:5432/tokenpilot';
    expect(withProductionSsl(base, { requireSsl: false })).toBe(base);
    expect(withProductionSsl(base, { requireSsl: true })).toBe(`${base}?sslmode=require`);
    expect(withProductionSsl(`${base}?sslmode=disable`, { requireSsl: true })).toBe(
      `${base}?sslmode=require`,
    );
    expect(withProductionSsl(`${base}?sslmode=verify-full`, { requireSsl: true })).toBe(
      `${base}?sslmode=verify-full`,
    );
  });

  it('configures pg TLS via sslmode in production while keeping local development non-TLS', () => {
    const local = toPgPoolConfig('postgresql://user:pass@localhost:5432/tokenpilot');
    expect(local.connectionString).toBe('postgresql://user:pass@localhost:5432/tokenpilot');

    const prod = toPgPoolConfig('postgresql://user:pass@render.example.com/db', {
      production: true,
    });
    expect(prod.connectionString).toBe(
      'postgresql://user:pass@render.example.com/db?sslmode=require',
    );

    const prodWithExistingMode = toPgPoolConfig(
      'postgresql://user:pass@render.example.com/db?sslmode=verify-full',
      { production: true },
    );
    expect(prodWithExistingMode.connectionString).toContain('sslmode=verify-full');
    expect(prodWithExistingMode.connectionString).not.toContain('sslmode=require');
  });

  it('detects production or Render environments for SSL', () => {
    expect(shouldUseDatabaseSsl({ NODE_ENV: 'production' })).toBe(true);
    expect(shouldUseDatabaseSsl({ NODE_ENV: 'development', RENDER: 'true' })).toBe(true);
    expect(shouldUseDatabaseSsl({ NODE_ENV: 'development' })).toBe(false);
    expect(shouldUseDatabaseSsl({ NODE_ENV: 'test' })).toBe(false);
  });
});
