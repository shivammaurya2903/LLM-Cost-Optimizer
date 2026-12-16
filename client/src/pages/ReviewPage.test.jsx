import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ReviewPage from './ReviewPage.jsx';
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
];

const partialDraft = {
  workloads: [
    {
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      requestsPerMonth: null,
      inputTokensPerRequest: 800,
      outputTokensPerRequest: null,
      taskType: 'summarization',
      qualityRequirement: null,
      repeatedPrefixShare: 0.4,
      batchEligibleShare: null,
      fieldMeta: {
        provider: {
          inferred: true,
          confidence: 0.9,
          reason: 'Named OpenAI in the description.',
        },
        modelId: {
          inferred: true,
          confidence: 0.75,
          reason: 'Mentioned GPT-6.2 Sol.',
        },
        inputTokensPerRequest: {
          inferred: true,
          confidence: 0.5,
          reason: 'Interpreted “long documents” as about 800 tokens.',
        },
      },
      assumptions: ['Assumed one summary per support conversation.'],
    },
  ],
  summary: 'Support-chat summarization workload.',
  followUpQuestions: ['How many requests do you run per month?'],
  warnings: ['Request volume was not stated in the description.'],
};

const completeDraft = {
  workloads: [
    {
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      requestsPerMonth: 1000,
      inputTokensPerRequest: 800,
      outputTokensPerRequest: 300,
      taskType: 'summarization',
      qualityRequirement: 'balanced',
      repeatedPrefixShare: 0.4,
      batchEligibleShare: 0.2,
    },
  ],
  summary: 'A fully specified support-chat workload.',
};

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
      return jsonResponse({ publicId: 'reportid1234567890', results: {} }, 201);
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** @param {unknown} draft */
function seedDraft(draft) {
  sessionStorage.setItem(
    INTAKE_DRAFT_STORAGE_KEY,
    JSON.stringify({ version: 1, draft, savedAt: '2026-12-16T00:00:00.000Z' }),
  );
}

function ReportProbe() {
  const { publicId } = useParams();
  return <div>report target {publicId}</div>;
}

function renderReview() {
  return render(
    <MemoryRouter initialEntries={['/review']}>
      <Routes>
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/intake" element={<div>intake target</div>} />
        <Route path="/workload" element={<div>manual target</div>} />
        <Route path="/report/:publicId" element={<ReportProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** @returns {boolean} whether a report POST happened */
function reportPostCall(fetchMock) {
  return fetchMock.mock.calls.find(
    ([url, options]) =>
      String(url).endsWith('/api/reports') && options && options.method === 'POST',
  );
}

describe('ReviewPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders inferred badges, blank null fields and preserved uncertainty', async () => {
    installFetch();
    seedDraft(partialDraft);
    renderReview();

    expect(screen.getAllByText('Inferred')).toHaveLength(3);
    expect(screen.getAllByText('Needs your input')).toHaveLength(4);
    expect(screen.getByTitle(/Named OpenAI in the description/i)).toBeInTheDocument();

    expect(screen.getByLabelText(/requests per month/i)).toHaveValue(null);
    expect(screen.getByLabelText(/output tokens per request/i)).toHaveValue(null);
    expect(screen.getByLabelText(/quality requirement/i)).toHaveValue('');
    expect(screen.getByLabelText(/batch-eligible share/i)).toHaveValue(null);

    expect(screen.getByText(/support-chat summarization workload/i)).toBeInTheDocument();
    expect(screen.getByText(/how many requests do you run per month\?/i)).toBeInTheDocument();
    expect(screen.getByText(/request volume was not stated/i)).toBeInTheDocument();
    expect(screen.getByText(/assumed one summary per support conversation/i)).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByText(/models across the documented providers/i)).toBeInTheDocument(),
    );
  });

  it('blocks confirmation while required fields are still blank', async () => {
    const fetchMock = installFetch();
    seedDraft(partialDraft);
    renderReview();

    await waitFor(() =>
      expect(screen.getByText(/models across the documented providers/i)).toBeInTheDocument(),
    );

    const confirm = screen.getByRole('button', { name: /confirm and calculate/i });
    expect(confirm).toBeDisabled();
    expect(screen.getByText(/4 fields still need your input/i)).toBeInTheDocument();

    fireEvent.click(confirm);
    expect(reportPostCall(fetchMock)).toBeUndefined();
  });

  it('posts confirmed lines with fractions and no field metadata, then navigates to the report', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetch();
    seedDraft(completeDraft);
    renderReview();

    const confirm = screen.getByRole('button', { name: /confirm and calculate/i });
    await waitFor(() => expect(confirm).toBeEnabled());

    await user.click(confirm);

    expect(await screen.findByText(/report target reportid1234567890/i)).toBeInTheDocument();

    const call = reportPostCall(fetchMock);
    expect(call).toBeTruthy();
    const body = JSON.parse(String(call && call[1] ? call[1].body : '{}'));
    expect(body.intakeSource).toBe('llm_confirmed');
    expect(body.workloadLines).toHaveLength(1);
    expect(body.workloadLines[0]).toEqual({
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
    expect(Object.keys(body.workloadLines[0])).toHaveLength(9);
    expect(body.workloadLines[0]).not.toHaveProperty('fieldMeta');
  });

  it('shows an empty state with both fallbacks when no draft exists', () => {
    const fetchMock = installFetch();
    renderReview();

    expect(screen.getByRole('heading', { name: /nothing to review yet/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start plain-english intake/i })).toHaveAttribute(
      'href',
      '/intake',
    );
    expect(screen.getByRole('link', { name: /enter workload manually/i })).toHaveAttribute(
      'href',
      '/workload',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores corrupt or outdated session drafts instead of crashing', () => {
    installFetch();
    sessionStorage.setItem(INTAKE_DRAFT_STORAGE_KEY, '{not-json');
    const first = renderReview();

    expect(screen.getByRole('heading', { name: /nothing to review yet/i })).toBeInTheDocument();

    first.unmount();
    sessionStorage.setItem(
      INTAKE_DRAFT_STORAGE_KEY,
      JSON.stringify({ version: 99, draft: completeDraft, savedAt: '2026-12-16' }),
    );
    renderReview();

    expect(screen.getByRole('heading', { name: /nothing to review yet/i })).toBeInTheDocument();
  });

  it('shows the catalogue error with retry and keeps confirmation blocked', async () => {
    installFetch({ pricingError: true });
    seedDraft(completeDraft);
    renderReview();

    expect(await screen.findByText(/could not reach the tokenpilot api/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry catalogue/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm and calculate/i })).toBeDisabled();
    expect(screen.getByText(/model catalogue has not loaded/i)).toBeInTheDocument();
  });
});
