import { describe, expect, it } from 'vitest';

import {
  assertPostgresUrl,
  isPostgresUrl,
  shouldEnablePgSsl,
  shouldRejectUnauthorized,
  toPgPoolConfig,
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

  it('keeps local dev and Render internal URLs non-TLS when no SSL parameter is supplied', () => {
    const local = toPgPoolConfig('postgresql://user:pass@localhost:5432/tokenpilot', {
      production: true,
    });
    expect(local.connectionString).toBe('postgresql://user:pass@localhost:5432/tokenpilot');
    expect(local.ssl).toBeUndefined();

    const internal = toPgPoolConfig('postgresql://user:pass@dpg-abc123-a/tokenpilot', {
      production: true,
    });
    expect(internal.connectionString).toBe('postgresql://user:pass@dpg-abc123-a/tokenpilot');
    expect(internal.ssl).toBeUndefined();
  });

  it('enables TLS for Render external hosts and explicit SSL parameters', () => {
    const external = toPgPoolConfig(
      'postgresql://user:pass@dpg-abc123-a.oregon-postgres.render.com/tokenpilot',
      { production: true },
    );
    expect(external.connectionString).toBe(
      'postgresql://user:pass@dpg-abc123-a.oregon-postgres.render.com/tokenpilot',
    );
    expect(external.ssl).toEqual({ rejectUnauthorized: true });

    const explicitRequire = toPgPoolConfig(
      'postgresql://user:pass@dpg-abc123-a/tokenpilot?sslmode=require',
      { production: true },
    );
    expect(explicitRequire.connectionString).toBe(
      'postgresql://user:pass@dpg-abc123-a/tokenpilot',
    );
    expect(explicitRequire.ssl).toEqual({ rejectUnauthorized: true });

    const explicitDisable = toPgPoolConfig(
      'postgresql://user:pass@dpg-abc123-a.oregon-postgres.render.com/tokenpilot?sslmode=disable',
      { production: true },
    );
    expect(explicitDisable.ssl).toBeUndefined();
  });

  it('supports an explicit Render self-signed certificate opt-out', () => {
    expect(shouldRejectUnauthorized({})).toBe(true);
    expect(shouldRejectUnauthorized({ PGSSL_REJECT_UNAUTHORIZED: 'false' })).toBe(Boolean(0));
    expect(shouldRejectUnauthorized({ PGSSL_REJECT_UNAUTHORIZED: 'true' })).toBe(true);

    const renderExternal = toPgPoolConfig(
      'postgresql://user:pass@dpg-abc123-a.oregon-postgres.render.com/tokenpilot',
      { production: true, environment: { PGSSL_REJECT_UNAUTHORIZED: 'false' } },
    );
    expect(renderExternal.ssl).toEqual({ rejectUnauthorized: Boolean(0) });
  });

  it('uses URL parameters to decide SSL mode in development too', () => {
    const sslUrl = new URL('postgresql://user:pass@localhost:5432/db?sslmode=require');
    expect(shouldEnablePgSsl(sslUrl, { production: false })).toBe(true);

    const localUrl = new URL('postgresql://user:pass@localhost:5432/db');
    expect(shouldEnablePgSsl(localUrl, { production: true })).toBe(false);

    const externalUrl = new URL(
      'postgresql://user:pass@dpg-abc123-a.oregon-postgres.render.com/db',
    );
    expect(shouldEnablePgSsl(externalUrl, { production: true })).toBe(true);
    expect(shouldEnablePgSsl(externalUrl, { production: false })).toBe(false);
  });
});
