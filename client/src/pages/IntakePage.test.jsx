import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import IntakePage from './workspace/IntakePage.jsx';
import { INTAKE_DRAFT_STORAGE_KEY } from '../lib/intakeDraft.js';

const description =
  'We run about 120,000 support chats a month on GPT-6.2 Sol, roughly 1,800 input tokens and 450 output tokens per reply.';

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
      assumptions: ['No usage numbers were stated.'],
    },
  ],
  summary: 'A support-chat workload with unknown volume.',
  followUpQuestions: ['How many requests do you run per month?'],
};

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}

function installIntakeResponse(payload, status = 200) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    if (String(url).endsWith('/api/intake') && options.method === 'POST') {
      return jsonResponse(payload, status);
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/app/new/describe']}>
      <Routes>
        <Route path="/app/new/describe" element={<IntakePage />} />
        <Route path="/app/new" element={<div>manual target</div>} />
        <Route path="/app/review" element={<div>review target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IntakePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores a validated draft and navigates to the review screen', async () => {
    const fetchMock = installIntakeResponse({ draft: extractedDraft });
    renderPage();

    const textarea = screen.getByLabelText('Your description');
    fireEvent.change(textarea, { target: { value: description } });

    const button = screen.getByRole('button', { name: /extract workload for review/i });
    expect(button).toBeEnabled();
    await userEvent.click(button);

    expect(await screen.findByText('review target')).toBeInTheDocument();

    const stored = JSON.parse(sessionStorage.getItem(INTAKE_DRAFT_STORAGE_KEY));
    expect(stored.version).toBe(1);
    expect(stored.draft.workloads).toHaveLength(1);
    expect(stored.draft.summary).toMatch(/support-chat/i);

    const intakeCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/intake'));
    expect(JSON.parse(intakeCall[1].body).text).toBe(description.trim());
  });

  it('maps a server failure code to specific, actionable copy', async () => {
    installIntakeResponse(
      {
        error: {
          code: 'LLM_TIMEOUT',
          message: 'upstream timed out',
          requestId: 'req_123',
        },
      },
      504,
    );
    renderPage();

    fireEvent.change(screen.getByLabelText('Your description'), {
      target: { value: description },
    });
    await userEvent.click(screen.getByRole('button', { name: /extract workload for review/i }));

    expect(await screen.findByText('The extraction timed out')).toBeInTheDocument();
    expect(screen.queryByText('review target')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(INTAKE_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('rejects a payload that fails the strict draft contract', async () => {
    installIntakeResponse({ draft: { workloads: [] } });
    renderPage();

    fireEvent.change(screen.getByLabelText('Your description'), {
      target: { value: description },
    });
    await userEvent.click(screen.getByRole('button', { name: /extract workload for review/i }));

    expect(await screen.findByText('The extraction returned an unusable draft')).toBeInTheDocument();
    expect(screen.queryByText('review target')).not.toBeInTheDocument();
  });
});
