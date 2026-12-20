import { describe, expect, it } from 'vitest';

import {
  DEFAULT_CORS_ORIGINS,
  isHttpOrigin,
  isLocalDevOrigin,
  isOriginAllowed,
  normalizeOrigin,
  parseCorsOrigins,
} from '../../src/lib/corsOrigins.js';

describe('CORS origin helpers', () => {
  it('normalizes trailing slashes/paths and accepts only http(s) origins', () => {
    expect(normalizeOrigin('https://tokenpilot1.netlify.app/')).toBe(
      'https://tokenpilot1.netlify.app',
    );
    expect(normalizeOrigin('  https://tokenpilot1.netlify.app/some/path/  ')).toBe(
      'https://tokenpilot1.netlify.app',
    );
    expect(normalizeOrigin('http://localhost:5173/')).toBe('http://localhost:5173');
    expect(normalizeOrigin('javascript:alert(1)')).toBe('');
    expect(normalizeOrigin('ftp://example.com')).toBe('');
    expect(normalizeOrigin('')).toBe('');
    expect(isHttpOrigin('https://example.com')).toBe(true);
    expect(isHttpOrigin('data:text/html,x')).toBe(false);
  });

  it('parses comma-separated origins with deduplication and defaults', () => {
    const origins = parseCorsOrigins([
      'https://tokenpilot1.netlify.app/',
      'https://preview.example.com, http://localhost:5173/',
    ]);
    expect(origins).toEqual(
      expect.arrayContaining([
        ...DEFAULT_CORS_ORIGINS,
        'https://tokenpilot1.netlify.app',
        'https://preview.example.com',
        'http://localhost:5173',
      ]),
    );
    expect(new Set(origins).size).toBe(origins.length);
  });

  it('allows the Netlify origin and any localhost port, rejects lookalikes', () => {
    const allowed = parseCorsOrigins([]);
    expect(isOriginAllowed('https://tokenpilot1.netlify.app', allowed)).toBe(true);
    expect(isOriginAllowed('https://tokenpilot1.netlify.app/', allowed)).toBe(true);
    expect(isOriginAllowed('http://localhost:5173', allowed)).toBe(true);
    expect(isOriginAllowed('http://localhost:4173', allowed)).toBe(true);
    expect(isOriginAllowed('http://localhost', allowed)).toBe(true);
    expect(isOriginAllowed('http://127.0.0.1:5173', allowed)).toBe(true);
    expect(isOriginAllowed('https://tokenpilot1.netlify.app.evil.example', allowed)).toBe(false);
    expect(isOriginAllowed('http://localhost.evil.example', allowed)).toBe(false);
    expect(isOriginAllowed('https://evil.example', allowed)).toBe(false);
    expect(isOriginAllowed(undefined, allowed)).toBe(true);
  });

  it('recognizes local dev origins specifically', () => {
    expect(isLocalDevOrigin('http://localhost:5173')).toBe(true);
    expect(isLocalDevOrigin('http://127.0.0.1:4173')).toBe(true);
    expect(isLocalDevOrigin('https://localhost:5173')).toBe(false);
    expect(isLocalDevOrigin('http://localhost.example.com')).toBe(false);
  });
});
