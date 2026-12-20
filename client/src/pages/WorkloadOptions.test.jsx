import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import NewAnalysisPage from './workspace/NewAnalysisPage.jsx';

const pricingModels = [
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    tier: 'mid',
    inputUsdPer1m: 2,
    outputUsdPer1m: 10,
    cachedInputUsdPer1m: 0.1,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: 'https://examples.com/pricing',
    dateChecked: '2026-12-16',
  },
];

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}

function installFetch() {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith('/api/pricing')) {
      return jsonResponse({
        models: pricingModels,
        dateChecked: '2026-12-16',
        meterlineDiscountPercent: 20,
      });
    }
    if (target.endsWith('/api/reports') && options.method === 'POST') {
      return jsonResponse(
        {
          publicId: 'publicid1234567890',
          report: {
            publicId: 'publicid1234567890',
            createdAt: '2026-12-20T10:00:00.000Z',
            baselineMonthlyCost: 1200,
            optimizedMonthlyCost: 800,
            monthlySavings: 400,
            annualSavings: 4800,
            savingsPercentage: 33.3,
            levers: {},
            lines: [],
            assumptions: [],
          },
        },
        201,
      );
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/app/new']}>
      <Routes>
        <Route path="/app/new" element={<NewAnalysisPage />} />
        <Route path="/report/:publicId" element={<div>report target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** @param {string} label @param {string} value */
async function fill(label, value) {
  await userEvent.type(screen.getByLabelText(label), value);
}

async function fillValidLine() {
  await waitFor(() =>
    expect(screen.getByText(/catalogue snapshot dec 16, 2026/i)).toBeInTheDocument(),
  );
  await fill('Requests per month', '1000');
  await fill('Input tokens per request', '800');
  await fill('Output tokens per request', '300');
  await fill('Repeated-prefix share', '40');
  await fill('Batch-eligible share', '20');
}

describe('NewAnalysisPage optimization scenario options', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends custom Meterline percent and disabled levers in the report payload', async () => {
    const fetchMock = installFetch();
    renderPage();
    await fillValidLine();

    await userEvent.click(screen.getByText(/optimization scenario options/i));
    await userEvent.type(screen.getByLabelText(/meterline committed-capacity scenario/i), '15');
    await userEvent.click(screen.getByLabelText(/disable batch pricing/i));
    await userEvent.click(screen.getByLabelText(/disable prompt caching/i));

    const submit = screen.getByRole('button', { name: /calculate estimated savings/i });
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);

    expect(await screen.findByText('report target')).toBeInTheDocument();
    const reportCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).endsWith('/api/reports') && options.method === 'POST',
    );
    const body = JSON.parse(reportCall[1].body);
    expect(body.intakeSource).toBe('manual');
    expect(body.meterlineDiscountPercent).toBe(15);
    expect(body.disabledLevers).toEqual(['caching', 'batch']);
  });

  it('rejects an out-of-range Meterline override without calling the API', async () => {
    const fetchMock = installFetch();
    renderPage();
    await fillValidLine();

    await userEvent.click(screen.getByText(/optimization scenario options/i));
    await userEvent.type(screen.getByLabelText(/meterline committed-capacity scenario/i), '150');

    const submit = screen.getByRole('button', { name: /calculate estimated savings/i });
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);

    expect(
      await screen.findByText(/must be between 0 and 100/i),
    ).toBeInTheDocument();
    const reportCalls = fetchMock.mock.calls.filter(
      ([url, options]) => String(url).endsWith('/api/reports') && options.method === 'POST',
    );
    expect(reportCalls).toHaveLength(0);
  });
});
