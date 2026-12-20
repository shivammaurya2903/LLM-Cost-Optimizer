import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PricingPage from './PricingPage.jsx';

const pricing = {
  dateChecked: '2026-12-20',
  meterlineDiscountPercent: 20,
  models: [
    {
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      displayName: 'GPT-6.2 Sol',
      tier: 'mid',
      inputUsdPer1m: 1.5,
      outputUsdPer1m: 10,
      cachedInputUsdPer1m: 0.15,
      supportsCaching: true,
      supportsBatch: true,
      batchDiscountPercent: 50,
      sourceUrl: 'https://example.com/pricing',
      dateChecked: '2026-12-20',
      isVerified: true,
      freshness: { status: 'fresh', dateChecked: '2026-12-20', ageDays: 0, maxAgeDays: 30 },
    },
  ],
};

const history = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  freshness: { status: 'fresh' },
  versions: [
    {
      priceVersionId: '2',
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      displayName: 'GPT-6.2 Sol',
      inputUsdPer1m: 1.5,
      outputUsdPer1m: 10,
      cachedInputUsdPer1m: 0.15,
      batchDiscountPercent: 50,
      supportsCaching: true,
      supportsBatch: true,
      sourceUrl: 'https://example.com/pricing',
      dateChecked: '2026-12-20',
      effectiveDate: '2026-12-20',
      isActive: true,
      isVerified: true,
    },
    {
      priceVersionId: '1',
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      displayName: 'GPT-6.2 Sol',
      inputUsdPer1m: 1,
      outputUsdPer1m: 10,
      cachedInputUsdPer1m: 0.1,
      batchDiscountPercent: 50,
      supportsCaching: true,
      supportsBatch: true,
      sourceUrl: 'https://example.com/pricing',
      dateChecked: '2026-12-19',
      effectiveDate: '2026-12-19',
      isActive: false,
      isVerified: true,
    },
  ],
  changes: [
    {
      fromVersionId: '1',
      toVersionId: '2',
      fromDateChecked: '2026-12-19',
      toDateChecked: '2026-12-20',
      changes: [
        { field: 'inputUsdPer1m', previous: 1, current: 1.5, percentChange: 50 },
        { field: 'cachedInputUsdPer1m', previous: 0.1, current: 0.15, percentChange: 50 },
      ],
    },
  ],
};

/** @param {unknown} data */
function jsonResponse(data) {
  return { ok: true, status: 200, json: async () => data };
}

describe('PricingPage price history dialog', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads and displays versions and recorded changes for a model', async () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.endsWith('/api/pricing')) return jsonResponse(pricing);
      if (target.endsWith('/api/pricing/openai/gpt-6.2-sol/history')) {
        return jsonResponse(history);
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <PricingPage />
      </MemoryRouter>,
    );

    const trigger = await screen.findByRole('button', {
      name: /view price history for gpt-6\.2 sol/i,
    });
    await userEvent.click(trigger);

    expect(
      await screen.findByRole('heading', { name: /price history — gpt-6\.2 sol/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/recorded changes/i)).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.getAllByText(/input \$\/1m/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\+50%/).length).toBe(2);
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith('/api/pricing/openai/gpt-6.2-sol/history'),
      ),
    ).toBe(true);
  });
});
