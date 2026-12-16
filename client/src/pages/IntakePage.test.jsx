import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import IntakePage from './IntakePage.jsx';
import { INTAKE_DRAFT_STORAGE_KEY } from '../lib/intakeDraft.js';

const description =
  'We run about 120,000 support chats each month on GPT-6.2 Sol. Each reply uses roughly 1,800 prompt tokens.';

const extractedDraft = {
  workloads: [
    {
      provider: null,
      modelId: null,
      requestsPerMonth: null,
      inputTokensPerRequest: null,
      outputTokensPerRequest: null,
      taskType: null,
      qualityRequirement: null,
      repeatedPrefixShare: null,
      batchEligibleShare: null,
      fieldMeta: {},
      assumptions: ['No usage numbers were stated in the description.'],
    },
  ],
  summary: 'A support-chat workload with unknown volume.',
  followUpQuestions: ['How many requests do you run per month?'],
};

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return {
    ok: status < 400,
    status,
    json: async () => data,
  };
}

/** @param {(url: string, options?: any) => Promise<any>} handler */
function installFetch(handler) {
  const fetchMock = vi.fn(handler);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** @param {unknown} [error] @param {number} [status] */
function installIntakeResponse(error, status = 200) {
  return installFetch(async (url, options = {}) => {
    if (String(url).endsWith('/api/intake') && options.method === 'POST') {
      if (status >= 400) return jsonResponse({ error }, status);
      return jsonResponse(error, status);
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/intake']}>
      <Routes>
        <Route path="/intake" element={<IntakePage />} />
        <Route path="/review" element={<div>review target</div>} />
        <Route path="/workload" element={<div>manual target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IntakePage', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores the validated draft in sessionStorage and navigates to review on success', async () => {
    const user = userEvent.setup();
    const fetchMock = installIntakeResponse({ draft: extractedDraft });

    renderPage();
    await user.type(screen.getByLabelText(/describe your workload/i), description);
    await user.click(screen.getByRole('button', { name: /extract workload for review/i }));

    expect(await screen.findByText('review target')).toBeInTheDocument();

    const call = fetchMock.mock.calls.find(
      ([url, options]) =>
        String(url).endsWith('/api/intake') && options && options.method === 'POST',
    );
    expect(call).toBeTruthy();
    expect(JSON.parse(String(call && call[1] ? call[1].body : '{}'))).toEqual({
      text: description,
    });

    const storedRaw = sessionStorage.getItem(INTAKE_DRAFT_STORAGE_KEY);
    expect(storedRaw).toBeTruthy();
    const stored = JSON.parse(String(storedRaw));
    expect(stored.version).toBe(1);
    expect(stored.draft.summary).toBe(extractedDraft.summary);
    expect(stored.draft.workloads).toHaveLength(1);
    expect(typeof stored.savedAt).toBe('string');
  });

  it('shows a code-specific invalid-response error plus the always-visible manual fallback', async () => {
    const user = userEvent.setup();
    installIntakeResponse(
      {
        code: 'LLM_INVALID_RESPONSE',
        message: 'The extraction service returned an invalid draft.',
      },
      422,
    );

    renderPage();
    await user.type(screen.getByLabelText(/describe your workload/i), description);
    await user.click(screen.getByRole('button', { name: /extract workload for review/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/unusable draft/i);
    expect(alert).toHaveTextContent(/LLM_INVALID_RESPONSE/);
    expect(screen.queryByText('review target')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(INTAKE_DRAFT_STORAGE_KEY)).toBeNull();

    const manualLinks = screen.getAllByRole('link', { name: /manual/i });
    expect(manualLinks.length).toBeGreaterThan(0);
    expect(manualLinks.some((link) => link.getAttribute('href') === '/workload')).toBe(true);
  });

  it('explains an extraction timeout', async () => {
    const user = userEvent.setup();
    installIntakeResponse(
      { code: 'LLM_TIMEOUT', message: 'The extraction timed out.' },
      504,
    );

    renderPage();
    await user.type(screen.getByLabelText(/describe your workload/i), description);
    await user.click(screen.getByRole('button', { name: /extract workload for review/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/timed out/i);
    expect(alert).toHaveTextContent(/LLM_TIMEOUT/);
    expect(screen.queryByText('review target')).not.toBeInTheDocument();
  });

  it('keeps submit disabled below the 20-character minimum', async () => {
    const user = userEvent.setup();
    const fetchMock = installIntakeResponse({ draft: extractedDraft });

    renderPage();
    const button = screen.getByRole('button', { name: /extract workload for review/i });
    expect(button).toBeDisabled();

    await user.type(screen.getByLabelText(/describe your workload/i), '1234567890123456789');
    expect(button).toBeDisabled();
    await user.click(button);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/describe your workload/i), '0');
    expect(button).toBeEnabled();
  });

  it('enforces the 4,000-character maximum in the attribute and in submit gating', () => {
    const fetchMock = installIntakeResponse({ draft: extractedDraft });
    renderPage();

    const textarea = screen.getByLabelText(/describe your workload/i);
    expect(textarea).toHaveAttribute('maxlength', '4000');

    fireEvent.change(textarea, { target: { value: 'a'.repeat(4001) } });

    const button = screen.getByRole('button', { name: /extract workload for review/i });
    expect(button).toBeDisabled();
    expect(screen.getByText(/over the limit/i)).toBeInTheDocument();

    fireEvent.click(button);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
