import { render, screen, waitFor } from '@testing-library/react';import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import NewAnalysisPage from './workspace/NewAnalysisPage.jsx';
import { DRAFT_STORAGE_KEY } from '../lib/workloadDraft.js';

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
    sourceUrl: 'https://developers.openai.com/api/docs/pricing',
    dateChecked: '2026-12-16T00:00:00.000Z',
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-luna',
    displayName: 'GPT-6.2 Luna',
    tier: 'small',
    inputUsdPer1m: 0.1,
    outputUsdPer1m: 0.5,
    cachedInputUsdPer1m: 0.01,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: 'https://developers.openai.com/api/docs/pricing',
    dateChecked: '2026-12-16T00:00:00.000Z',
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
      return jsonResponse({ models: pricingModels, dateChecked: '2026-12-16' });
    }
    if (target.endsWith('/api/reports') && options.method === 'POST') {
      return jsonResponse(
        {
          publicId: 'publicid1234567890',
          report: {
            publicId: 'publicid1234567890',
            createdAt: '2026-12-16T10:00:00.000Z',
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
        <Route path="/app/new/describe" element={<div>describe target</div>} />
        <Route path="/report/:publicId" element={<div>report target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** @param {string} label @param {string} value */
async function fill(label, value) {
  await userEvent.type(screen.getByLabelText(label), value);
}

describe('NewAnalysisPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders one line, fills the first catalogue model, and links both modes', async () => {
    installFetch();
    renderPage();

    expect(
      screen.getByRole('heading', { name: /price your actual workload/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 of 20 lines')).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByText(/catalogue snapshot dec 16, 2026/i)).toBeInTheDocument(),
    );

    const plainEnglish = screen.getByRole('link', { name: /plain english/i });
    expect(plainEnglish).toHaveAttribute('href', '/app/new/describe');
    expect(screen.getByRole('link', { name: /manual entry/i })).toHaveAttribute(
      'href',
      '/app/new',
    );
  });

  it('blocks submission with a specific validation summary and sends nothing', async () => {
    const fetchMock = installFetch();
    renderPage();

    const submit = screen.getByRole('button', { name: /calculate estimated savings/i });
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);

    expect(await screen.findByText('Your estimate was not calculated')).toBeInTheDocument();
    expect(screen.getByText(/fix 5 fields before calculating/i)).toBeInTheDocument();

    const reportCalls = fetchMock.mock.calls.filter(
      ([url, options]) => String(url).endsWith('/api/reports') && options.method === 'POST',
    );
    expect(reportCalls).toHaveLength(0);
  });

  it('flushes a pending draft edit on unmount and restores it on remount', async () => {
    localStorage.clear();
    installFetch();
    const first = renderPage();

    await waitFor(() =>
      expect(screen.getByText(/catalogue snapshot dec 16, 2026/i)).toBeInTheDocument(),
    );
    await userEvent.type(screen.getByLabelText('Requests per month'), '4321');
    // Unmount before the 250 ms autosave debounce fires.
    first.unmount();

    const draft = JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY));
    expect(draft.value[0].requestsPerMonth).toBe('4321');

    renderPage();
    expect(screen.getByLabelText('Requests per month')).toHaveValue(4321);
  });

  it('persists the draft and submits converted numbers, then navigates to the report', async () => {
    const fetchMock = installFetch();
    renderPage();

    await waitFor(() =>
      expect(screen.getByText(/catalogue snapshot dec 16, 2026/i)).toBeInTheDocument(),
    );

    await fill('Requests per month', '120000');
    await fill('Input tokens per request', '1800');
    await fill('Output tokens per request', '450');
    await fill('Repeated-prefix share', '40');
    await fill('Batch-eligible share', '20');

    await waitFor(
      () => expect(screen.getByText('Draft saved in this browser')).toBeInTheDocument(),
      { timeout: 3000 },
    );
    const draft = JSON.parse(localStorage.getItem(DRAFT_STORAGE_KEY));
    expect(draft.version).toBe(1);
    expect(draft.value[0].requestsPerMonth).toBe('120000');

    const submit = screen.getByRole('button', { name: /calculate estimated savings/i });
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);

    expect(await screen.findByText('report target')).toBeInTheDocument();

    const reportCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).endsWith('/api/reports') && options.method === 'POST',
    );
    const body = JSON.parse(reportCall[1].body);
    expect(body.intakeSource).toBe('manual');
    expect(body.workloadLines[0]).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      requestsPerMonth: 120000,
      inputTokensPerRequest: 1800,
      outputTokensPerRequest: 450,
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 0.2,
    });
  });
});
