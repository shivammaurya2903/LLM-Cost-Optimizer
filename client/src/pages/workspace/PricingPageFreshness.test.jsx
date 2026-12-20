import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PricingPage from './PricingPage.jsx';

const response = {
  dateChecked: '2026-12-16',
  meterlineDiscountPercent: 15,
  freshness: {
    status: 'mixed',
    freshCount: 1,
    staleCount: 1,
    unknownCount: 0,
    staleAfterDays: 30,
    verifiedCount: 1,
  },
  models: [
    {
      provider: 'openai',
      modelId: 'gpt-fresh',
      displayName: 'GPT Fresh',
      tier: 'mid',
      inputUsdPer1m: 2,
      outputUsdPer1m: 10,
      cachedInputUsdPer1m: 0.2,
      supportsCaching: true,
      supportsBatch: true,
      batchDiscountPercent: 50,
      sourceUrl: 'https://example.com/pricing',
      dateChecked: '2026-12-16',
      isVerified: true,
      freshness: { status: 'fresh', dateChecked: '2026-12-16', ageDays: 4, maxAgeDays: 30 },
    },
    {
      provider: 'google',
      modelId: 'gemini-stale',
      displayName: 'Gemini Stale',
      tier: 'small',
      inputUsdPer1m: 0.25,
      outputUsdPer1m: 1.5,
      cachedInputUsdPer1m: null,
      supportsCaching: false,
      supportsBatch: false,
      batchDiscountPercent: 0,
      sourceUrl: 'https://example.com/pricing',
      dateChecked: '2026-01-01',
      isVerified: false,
      freshness: { status: 'stale', dateChecked: '2026-01-01', ageDays: 349, maxAgeDays: 30 },
    },
  ],
};

/** @param {unknown} data */
function jsonResponse(data) {
  return { ok: true, status: 200, json: async () => data };
}

describe('PricingPage freshness and verification indicators', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('warns about stale prices and shows verified/freshness badges', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(response)));
    render(
      <MemoryRouter>
        <PricingPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/some prices are stale/i)).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 active price snapshots/i)).toBeInTheDocument();
    expect(screen.getByText('GPT Fresh')).toBeInTheDocument();
    expect(screen.getByText('Fresh')).toBeInTheDocument();
    expect(screen.getByText('Stale')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByText('Unverified')).toBeInTheDocument();
  });
});
