import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ReviewPage from './workspace/ReviewPage.jsx';
import { INTAKE_DRAFT_STORAGE_KEY } from '../lib/intakeDraft.js';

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
];

const baseWorkload = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 120000,
  inputTokensPerRequest: 1800,
  outputTokensPerRequest: 450,
  taskType: 'support_chat',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.2,
  fieldMeta: {
    provider: { inferred: true, confidence: 0.9, reason: 'Named OpenAI.' },
  },
  assumptions: [],
};

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}

function installFetch({ reportStatus = 201 } = {}) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith('/api/pricing')) {
      return jsonResponse({ models: pricingModels, dateChecked: '2026-12-16' });
    }
    if (target.endsWith('/api/reports') && options.method === 'POST') {
      if (reportStatus >= 400) {
        return jsonResponse(
          { error: { code: 'VALIDATION_FAILED', message: 'Invalid workload.' } },
          reportStatus,
        );
      }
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

function seedDraft(workload) {
  sessionStorage.setItem(
    INTAKE_DRAFT_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      draft: { workloads: [workload], summary: 'Extracted support-chat workload.' },
      savedAt: '2026-12-16T10:00:00.000Z',
    }),
  );
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/app/review']}>
      <Routes>
        <Route path="/app/review" element={<ReviewPage />} />
        <Route path="/app/new" element={<div>manual target</div>} />
        <Route path="/app/new/describe" element={<div>intake target</div>} />
        <Route path="/report/:publicId" element={<div>report target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ReviewPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows an honest empty state without a stored draft', () => {
    const fetchMock = installFetch();
    renderPage();

    expect(screen.getByText('Nothing to review yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start plain-english intake/i })).toHaveAttribute(
      'href',
      '/app/new/describe',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('confirms a complete draft, creates the report and records history', async () => {
    seedDraft(baseWorkload);
    const fetchMock = installFetch();
    renderPage();

    const confirm = await screen.findByRole('button', { name: /confirm and calculate/i });
    await waitFor(() => expect(confirm).toBeEnabled());

    expect(screen.getAllByText('Inferred').length).toBeGreaterThan(0);

    await userEvent.click(confirm);
    expect(await screen.findByText('report target')).toBeInTheDocument();

    const reportCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).endsWith('/api/reports') && options.method === 'POST',
    );
    const body = JSON.parse(reportCall[1].body);
    expect(body.intakeSource).toBe('llm_confirmed');
    expect(body.workloadLines).toHaveLength(1);
    expect(body.workloadLines[0]).toMatchObject({
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      requestsPerMonth: 120000,
      repeatedPrefixShare: 0.4,
    });

    expect(sessionStorage.getItem(INTAKE_DRAFT_STORAGE_KEY)).toBeNull();
    const history = JSON.parse(localStorage.getItem('tokenpilot.reports.v1'));
    expect(history.value[0].publicId).toBe('publicid1234567890');
  });

  it('blocks confirmation until blank extracted values get user input', async () => {
    seedDraft({ ...baseWorkload, requestsPerMonth: null });
    installFetch();
    renderPage();

    const confirm = await screen.findByRole('button', { name: /confirm and calculate/i });
    await waitFor(() => expect(screen.getByText(/1 field still needs your input/i)).toBeInTheDocument());
    expect(confirm).toBeDisabled();
    expect(screen.getByText('Needs your input')).toBeInTheDocument();

    await userEvent.type(screen.getByRole('spinbutton', { name: /requests per month/i }), '120000');
    await waitFor(() => expect(confirm).toBeEnabled());
  });
});
