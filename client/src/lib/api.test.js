import { describe, expect, it } from 'vitest';

import {
  joinApiUrl,
  normalizeApiBaseUrl,
  resolveApiBaseUrl,
} from './api.js';

describe('frontend API base URL resolution', () => {
  it('strips trailing slashes', () => {
    expect(normalizeApiBaseUrl('https://llm-cost-optimizer-huig.onrender.com///')).toBe(
      'https://llm-cost-optimizer-huig.onrender.com',
    );
    expect(normalizeApiBaseUrl('  https://api.example.com/  ')).toBe('https://api.example.com');
    expect(normalizeApiBaseUrl('')).toBe('');
    expect(normalizeApiBaseUrl(null)).toBe('');
  });

  it('prefers VITE_API_URL, supports legacy VITE_API_BASE_URL, and avoids localhost in production', () => {
    expect(
      resolveApiBaseUrl({
        VITE_API_URL: 'https://llm-cost-optimizer-huig.onrender.com/',
        VITE_API_BASE_URL: 'https://old.example.com',
      }),
    ).toBe('https://llm-cost-optimizer-huig.onrender.com');

    expect(
      resolveApiBaseUrl({
        VITE_API_BASE_URL: 'https://legacy.example.com/',
      }),
    ).toBe('https://legacy.example.com');

    expect(resolveApiBaseUrl({ MODE: 'production', DEV: false, PROD: true })).toBe('');
    expect(
      resolveApiBaseUrl({
        MODE: 'production',
        DEV: false,
        PROD: true,
        VITE_API_URL: 'http://localhost:5000',
      }),
    ).toBe('');
    expect(resolveApiBaseUrl({ MODE: 'test', DEV: true, PROD: false })).toBe('');
    expect(
      resolveApiBaseUrl(
        { MODE: 'development', DEV: true, PROD: false },
        'http://localhost:5000',
      ),
    ).toBe('http://localhost:5000');
  });

  it('joins base and path without creating double slashes', () => {
    expect(joinApiUrl('https://llm-cost-optimizer-huig.onrender.com/', '/api/pricing')).toBe(
      'https://llm-cost-optimizer-huig.onrender.com/api/pricing',
    );
    expect(joinApiUrl('https://api.example.com///', '/api/reports')).toBe(
      'https://api.example.com/api/reports',
    );
    expect(joinApiUrl('', '/api/pricing')).toBe('/api/pricing');
    expect(joinApiUrl('', 'api/pricing')).toBe('/api/pricing');
    expect(joinApiUrl('https://api.example.com', 'api/leads')).toBe(
      'https://api.example.com/api/leads',
    );
  });
});
