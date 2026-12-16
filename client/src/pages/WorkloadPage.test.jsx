import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import WorkloadPage from './WorkloadPage.jsx';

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
    modelId: 'gpt-6-luna',
    displayName: 'GPT-6 Luna',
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
  {
    provider: 'anthropic',
    modelId: 'claude-haiku-5.5',
    displayName: 'Claude Haiku 5.5',
    tier: 'small',
    inputUsdPer1m: 0.1,
    outputUsdPer1m: 0.5,
    cachedInputUsdPer1m: 0.01,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountPercent: 50,
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    dateChecked: '2026-12-16T00:00:00.000Z',
  },
];

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return {
    ok: status < 400,
    status,
    json: async () => data,
  };
}

/** @param {{ pricingError?: boolean }} [options] */
function installFetch({ pricingError = false } = {}) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith('/api/pricing')) {
      if (pricingError) throw new Error('network down');
      return jsonResponse({ models: pricingModels, dateChecked: '2026-12-16' });
    }
    if (target.endsWith('/api/reports') && options.method === 'POST') {
      return jsonResponse({ publicId: 'publicid1234567890', results: {} }, 201);
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/workload']}>
      <Routes>
        <Route path="/workload" element={<WorkloadPage />} />
        <Route path="/report/:publicId" element={<div>dashboard target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** @param {ReturnType<typeof userEvent.setup>} user */
async function fillValidLine(user) {
  await user.type(screen.getByLabelText(/requests per month/i), '1000');
  await user.type(screen.getByLabelText(/input tokens per request/i), '800');
  await user.type(screen.getByLabelText(/output tokens per request/i), '300');
  await user.type(screen.getByLabelText(/repeated-prefix share/i), '40');
  await user.type(screen.getByLabelText(/batch-eligible share/i), '20');
}

describe('WorkloadPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders one workload line and fills the first documented model once pricing loads', async () => {
    installFetch();
    renderPage();

    expect(screen.getByRole('heading', { name: /workload line 1/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/requests per month/i)).toBeInTheDocument();

    await waitFor(() => expect(screen.getByLabelText(/^model$/i)).toHaveValue('gpt-6.2-sol'));
  });

  it('adds and removes workload lines', async () => {
    const user = userEvent.setup();
    installFetch();
    renderPage();

    await screen.findByRole('heading', { name: /workload line 1/i });
    await user.click(screen.getByRole('button', { name: /add workload line/i }));
    expect(screen.getByRole('heading', { name: /workload line 2/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /remove workload line 1/i }));
    expect(screen.getAllByRole('heading', { name: /workload line \d/i })).toHaveLength(1);
  });

  it('blocks submission with a clear message when a percentage is out of range', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetch();
    renderPage();

    await waitFor(() => expect(screen.getByLabelText(/^model$/i)).toHaveValue('gpt-6.2-sol'));
    await fillValidLine(user);
    const prefix = screen.getByLabelText(/repeated-prefix share/i);
    await user.clear(prefix);
    await user.type(prefix, '150');

    await user.click(screen.getByRole('button', { name: /calculate estimated savings/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/fix 1 field before calculating/i);
    expect(screen.getByText(/between 0 and 100/i)).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/reports')),
    ).toBe(false);
  });

  it('persists the draft across a remount', async () => {
    const user = userEvent.setup();
    installFetch();
    const first = renderPage();

    await waitFor(() => expect(screen.getByLabelText(/^model$/i)).toHaveValue('gpt-6.2-sol'));
    await user.type(screen.getByLabelText(/requests per month/i), '5000');

    await waitFor(() =>
      expect(localStorage.getItem('tokenpilot.draft.v1') ?? '').toContain('5000'),
    );

    first.unmount();
    renderPage();

    expect(screen.getByLabelText(/requests per month/i)).toHaveValue(5000);
  });

  it('ignores a corrupt stored draft instead of crashing', () => {
    localStorage.setItem('tokenpilot.draft.v1', '{not-json');
    installFetch();
    renderPage();

    expect(screen.getByRole('heading', { name: /workload line 1/i })).toBeInTheDocument();
  });

  it('submits the mapped payload and navigates to the created report', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetch();
    renderPage();

    await waitFor(() => expect(screen.getByLabelText(/^model$/i)).toHaveValue('gpt-6.2-sol'));
    await fillValidLine(user);
    await user.click(screen.getByRole('button', { name: /calculate estimated savings/i }));

    await waitFor(() => expect(screen.getByText('dashboard target')).toBeInTheDocument());

    const call = fetchMock.mock.calls.find(
      ([url, options]) =>
        String(url).endsWith('/api/reports') && options && options.method === 'POST',
    );
    expect(call).toBeTruthy();
    const body = JSON.parse(String(call && call[1] ? call[1].body : '{}'));
    expect(body.intakeSource).toBe('manual');
    expect(body.workloadLines).toHaveLength(1);
    expect(body.workloadLines[0]).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      requestsPerMonth: 1000,
      inputTokensPerRequest: 800,
      outputTokensPerRequest: 300,
      taskType: 'summarization',
      qualityRequirement: 'balanced',
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 0.2,
    });
  });

  it('shows a catalogue error with retry and keeps submission disabled', async () => {
    installFetch({ pricingError: true });
    renderPage();

    expect(await screen.findByText(/could not reach the tokenpilot api/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry catalogue/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /calculate estimated savings/i }),
    ).toBeDisabled();
  });
});
