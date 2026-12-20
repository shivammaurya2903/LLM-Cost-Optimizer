import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ModelRouterPage from './ModelRouterPage.jsx';

const recommendation = {
  selected: {
    provider: 'openai',
    modelId: 'gpt-6-luna',
    displayName: 'GPT-6 Luna',
    tier: 'small',
    estimatedMonthlyCost: 42.5,
    inputUsdPer1m: 0.1,
    outputUsdPer1m: 0.5,
    isVerified: true,
  },
  candidates: [
    {
      rank: 1,
      provider: 'openai',
      modelId: 'gpt-6-luna',
      displayName: 'GPT-6 Luna',
      tier: 'small',
      inputUsdPer1m: 0.1,
      outputUsdPer1m: 0.5,
      estimatedMonthlyCost: 42.5,
    },
  ],
  excluded: [
    {
      provider: 'openai',
      modelId: 'gpt-6.2-astra',
      displayName: 'GPT-6.2 Astra',
      tier: 'flagship',
      reasons: ['Tier "flagship" does not meet the "balanced" quality requirement.'],
    },
  ],
  explanation: [
    'Selected GPT-6 Luna (openai/gpt-6-luna) at an estimated $42.50/month list-price cost.',
    'Tier "small" satisfies the "balanced" quality requirement.',
  ],
  assumptions: ['Estimated monthly cost is a projection from the supplied token and request counts.'],
};

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ModelRouterPage />
    </MemoryRouter>,
  );
}

describe('ModelRouterPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submits constraints and renders the selected model with explanations', async () => {
    const fetchMock = vi.fn(
      async (
        /** @type {string} */ _url,
        /** @type {{ body?: string }} */ _options,
      ) => jsonResponse({ recommendation }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderPage();

    expect(
      screen.getByRole('heading', { name: /model router/i }),
    ).toBeInTheDocument();

    const requests = screen.getByLabelText(/requests per month/i);
    await userEvent.clear(requests);
    await userEvent.type(requests, '5000');
    await userEvent.click(screen.getByLabelText(/streaming responses/i));

    await userEvent.click(screen.getByRole('button', { name: /recommend a model/i }));

    expect((await screen.findAllByText('GPT-6 Luna')).length).toBeGreaterThan(0);
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getAllByText(/\$42\.50/).length).toBeGreaterThan(0);
    expect(screen.getByText(/why this model/i)).toBeInTheDocument();
    expect(
      screen.getByText(/tier "small" satisfies the "balanced" quality requirement/i),
    ).toBeInTheDocument();

    const [, options] = fetchMock.mock.calls[0];
    const body = JSON.parse(options.body ?? '{}');
    expect(body.requestsPerMonth).toBe(5000);
    expect(body.requiredCapabilities).toEqual({ streaming: true });
    expect(body).not.toHaveProperty('inputUsdPer1m');
  });

  it('validates numeric input before calling the API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderPage();

    const requests = screen.getByLabelText(/requests per month/i);
    await userEvent.clear(requests);
    await userEvent.type(requests, '-5');
    await userEvent.click(screen.getByRole('button', { name: /recommend a model/i }));

    expect(await screen.findByText(/could not compute a recommendation/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
