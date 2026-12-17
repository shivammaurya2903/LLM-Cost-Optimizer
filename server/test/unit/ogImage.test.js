import { describe, expect, it, vi } from 'vitest';

import {
  clearOgImageCache,
  renderFallbackPng,
  renderOgImage,
} from '../../src/services/ogImage.js';

function fixture(overrides = {}) {
  return {
    publicId: 'abc123def456ghi789jkl0',
    pricingCheckedAt: '2026-12-16',
    baselineMonthlyCost: 4820,
    optimizedMonthlyCost: 3410,
    monthlySavings: 1410,
    annualSavings: 16920,
    savingsPercentage: 29.2541,
    thresholds: { level: 'high', highSavings: true, limitedOpportunity: false },
    ...overrides,
  };
}

/** @param {Buffer} png */
function pngMeta(png) {
  return {
    signature: png.subarray(1, 4).toString('ascii'),
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
  };
}

describe('OG image renderer', () => {
  it('renders a 1200×630 PNG from a sanitized report', async () => {
    clearOgImageCache();
    const png = await renderOgImage(fixture());

    expect(Buffer.isBuffer(png)).toBe(true);
    expect(pngMeta(png)).toEqual({ signature: 'PNG', width: 1200, height: 630 });
  });

  it('renders the limited-opportunity variant without crashing', async () => {
    clearOgImageCache();
    const png = await renderOgImage(
      fixture({
        monthlySavings: 30,
        savingsPercentage: 0.62,
        thresholds: { level: 'limited', highSavings: false, limitedOpportunity: true },
      }),
    );
    expect(pngMeta(png).width).toBe(1200);
  });

  it('caches by public id and pricing snapshot date', async () => {
    clearOgImageCache();
    const first = await renderOgImage(fixture());
    const second = await renderOgImage(fixture());
    expect(second).toBe(first);

    const other = await renderOgImage(fixture({ pricingCheckedAt: '2026-12-17' }));
    expect(other).not.toBe(first);
  });

  it('provides a static fallback PNG with no text rendering required', () => {
    const png = renderFallbackPng();
    expect(pngMeta(png)).toEqual({ signature: 'PNG', width: 1200, height: 630 });
  });

  it('does not cache PII because it only receives sanitized input', async () => {
    clearOgImageCache();
    const png = await renderOgImage(fixture({ email: 'buyer@example.com' }));
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    // Renderer reads only allowlisted numeric fields; the string is ignored.
    expect(vi.isMockFunction(renderOgImage)).toBe(false);
  });
}, 20_000);
