import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PricingPage from './PricingPage.jsx';

const models = [
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    tier: 'flagship',
    inputUsdPer1m: 2.5,
    outputUsdPer1m: 15,
    cachedInputUsdPer1m: 0.25,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: 'https://developers.openai.com/api/docs/pricing',
    dateChecked: '2026-12-16T00:00:00.000Z',
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-luna',
    displayName: 'GPT-6.2 Luna',
    tier: 'mid',
    inputUsdPer1m: 0.4,
    outputUsdPer1m: 1.6,
    cachedInputUsdPer1m: 0.04,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: 'https://developers.openai.com/api/docs/pricing',
    dateChecked: '2026-12-16T00:00:00.000Z',
  },
  {
    provider: 'anthropic',
    modelId: 'claude-haiku-5.5',
    displayName: 'Claude Haiku 5.5',
    tier: 'small',
    inputUsdPer1m: 0.25,
    outputUsdPer1m: 1.25,
    cachedInputUsdPer1m: null,
    supportsCaching: false,
    supportsBatch: false,
    batchDiscountPercent: 0,
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    dateChecked: '2026-12-16T00:00:00.000Z',
  },
];

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}

function installFetch(handler) {
  const fetchMock = vi.fn(handler);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  return render(
    <MemoryRouter>
      <PricingPage />
    </MemoryRouter>,
  );
}

describe('PricingPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the dated catalogue and filters by model name', async () => {
    installFetch(async () => jsonResponse({ models, dateChecked: '2026-12-16' }));
    renderPage();

    expect(
      await screen.findByRole('heading', { name: /model price catalogue/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText('GPT-6.2 Sol')).toBeInTheDocument();
    expect(screen.getByText('Claude Haiku 5.5')).toBeInTheDocument();
    expect(screen.getByText(/showing 3 of 3 models/i)).toBeInTheDocument();

    const search = screen.getByLabelText('Search models');
    await userEvent.type(search, 'luna');

    await waitFor(() =>
      expect(screen.getByText(/showing 1 of 3 models/i)).toBeInTheDocument(),
    );
    expect(screen.getByText('GPT-6.2 Luna')).toBeInTheDocument();
    expect(screen.queryByText('GPT-6.2 Sol')).not.toBeInTheDocument();
  });

  it('shows a retryable error when the catalogue cannot be loaded', async () => {
    const fetchMock = installFetch(async () => {
      throw new Error('network down');
    });
    renderPage();

    expect(await screen.findByText('Could not load the price catalogue')).toBeInTheDocument();
    const callsBefore = fetchMock.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(fetchMock.mock.calls.length).toBeGreaterThan(callsBefore);
  });
});
