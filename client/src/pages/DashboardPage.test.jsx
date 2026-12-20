import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import DashboardPage from './DashboardPage.jsx';

vi.mock('../components/report/CostComparisonChart.jsx', () => ({
  default: () => <div>Cost comparison chart</div>,
}));

vi.mock('../components/report/ContributionChart.jsx', () => ({
  default: () => <div>Contribution chart</div>,
  LEVER_META: [
    { key: 'routing', label: 'Intelligent routing', color: '#2563EB' },
    { key: 'downgrade', label: 'Model downgrade', color: '#3B82F6' },
    { key: 'caching', label: 'Prompt caching', color: '#14B8A6' },
    { key: 'batch', label: 'Batch processing', color: '#2DD4BF' },
    { key: 'meterline', label: 'Meterline (assumption)', color: '#94A3B8' },
  ],
}));

/** @param {unknown} data @param {number} [status] */
function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}

function makeReport(overrides = {}) {
  return {
    publicId: 'abc123def456ghi789jkl0',
    createdAt: '2026-12-16T12:00:00.000Z',
    currency: 'USD',
    baselineMonthlyCost: 4820,
    optimizedMonthlyCost: 3410,
    monthlySavings: 1410,
    annualSavings: 16920,
    savingsPercentage: 29.2541,
    meterlineDiscountPercent: 20,
    pricingCheckedAt: '2026-12-16',
    levers: { routing: 640, downgrade: 0, caching: 360, batch: 410, meterline: 282 },
    options: [
      { lever: 'routing', monthlySavings: 640, eligible: true, reason: 'Small tier exists.' },
      { lever: 'batch', monthlySavings: 410, eligible: true, reason: 'Batch pricing documented.' },
      { lever: 'caching', monthlySavings: 360, eligible: true, reason: 'Cached price documented.' },
    ],
    topOptions: [
      { lever: 'routing', monthlySavings: 640, eligible: true, reason: 'Small tier exists.' },
    ],
    thresholds: { level: 'standard', highSavings: false, limitedOpportunity: false },
    lines: [
      {
        index: 0,
        provider: 'openai',
        modelId: 'gpt-6.2-sol',
        displayName: 'GPT-6.2 Sol',
        baselineMonthlyCost: 4820,
        optimizedMonthlyCost: 3410,
        monthlySavings: 1410,
        levers: { routing: 640, downgrade: 0, caching: 360, batch: 410, meterline: 282 },
        eligibility: {
          routing: { eligible: true, reason: 'Small tier exists.' },
          caching: { eligible: true, reason: 'Cached price documented.' },
          batch: { eligible: true, reason: 'Batch pricing documented.' },
        },
        alternativeModel: { modelId: 'gpt-6-luna', displayName: 'GPT-6 Luna', monthlyCost: 900 },
        assumptions: ['Caching assumes steady-state reads.'],
        explanation: 'Routing moves a modeled share of summarization traffic to a smaller model.',
      },
    ],
    assumptions: ['Routing is a documented heuristic.', 'Meterline 20% is an assumption.'],
    disclaimer:
      'Estimates are not guarantees. The 20% Meterline discount is an assignment assumption.',
    ...overrides,
  };
}

/** @param {ReturnType<typeof makeReport>} report */
function installFetch(report) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const target = String(url);
    if (options.method === 'POST' && target.endsWith('/api/leads')) {
      return jsonResponse({ status: 'received' }, 201);
    }
    if (target.includes('/api/reports/')) {
      return jsonResponse({ report }, 200);
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/report/abc123def456ghi789jkl0']}>
      <Routes>
        <Route path="/report/:publicId" element={<DashboardPage />} />
        <Route path="/workload" element={<div>workload target</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DashboardPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the headline numbers, lever contributions and per-line explanation', async () => {
    installFetch(makeReport());
    renderDashboard();

    expect(await screen.findByText('Where your LLM spend is going.')).toBeInTheDocument();

    const totals = within(screen.getByRole('region', { name: 'Report totals' }));
    expect(totals.getByText('$4,820.00')).toBeInTheDocument();
    expect(totals.getByText('$3,410.00')).toBeInTheDocument();
    expect(totals.getByText('$1,410.00')).toBeInTheDocument();
    expect(totals.getByText('$16,920.00')).toBeInTheDocument();
    expect(totals.getByText(/29\.3%/)).toBeInTheDocument();

    expect(
      screen.getByText(/Routing moves a modeled share of summarization traffic/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/prices checked Dec 16, 2026/i)).toBeInTheDocument();
    expect(
      /** @type {HTMLInputElement} */ (screen.getByLabelText('Public report URL')).value,
    ).toContain('/r/abc123def456ghi789jkl0');
    expect(screen.getByRole('link', { name: /interactive report/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/share/abc123def456ghi789jkl0'),
    );
  });

  it('does not claim a Meterline discount when the scenario is disabled', async () => {
    installFetch(makeReport({ meterlineDiscountPercent: 0 }));
    renderDashboard();

    const totals = await screen.findByRole('region', { name: 'Report totals' });
    expect(within(totals).getByText(/Meterline committed-capacity scenario is disabled/i)).toBeInTheDocument();
    expect(within(totals).queryByText(/Includes the 0%/i)).not.toBeInTheDocument();
  });

  it('shows the Meterline CTA when estimated monthly savings exceed $1,000', async () => {
    installFetch(makeReport({ thresholds: { level: 'high', highSavings: true, limitedOpportunity: false } }));
    renderDashboard();

    expect(
      await screen.findByText('Estimated savings exceed $1,000 per month.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Talk to Meterline' })).toBeInTheDocument();
    expect(
      screen.getByText(/Share a work email and Meterline can follow up about this report/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request a follow-up' })).toBeInTheDocument();
  });

  it('is honest for a low-savings workload and offers price-drop alerts', async () => {
    installFetch(
      makeReport({
        monthlySavings: 30,
        optimizedMonthlyCost: 4790,
        savingsPercentage: 0.62,
        thresholds: { level: 'limited', highSavings: false, limitedOpportunity: true },
      }),
    );
    renderDashboard();

    expect(
      await screen.findByText('The honest answer: limited optimization opportunity.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Get notified when prices move.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Get price alerts' })).toBeInTheDocument();
    expect(
      screen.queryByText('Estimated savings exceed $1,000 per month.'),
    ).not.toBeInTheDocument();
  });

  it('submits a lead with the price-alert source for limited opportunities', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetch(
      makeReport({
        monthlySavings: 30,
        optimizedMonthlyCost: 4790,
        savingsPercentage: 0.62,
        thresholds: { level: 'limited', highSavings: false, limitedOpportunity: true },
      }),
    );
    renderDashboard();

    await screen.findByText('Get notified when prices move.');
    await user.type(screen.getByLabelText(/work email/i), 'buyer@example.com');
    await user.click(screen.getByRole('button', { name: 'Get price alerts' }));

    await waitFor(() =>
      expect(
        screen.getByText(/your details were received/i),
      ).toBeInTheDocument(),
    );

    const call = fetchMock.mock.calls.find(
      ([url, options]) =>
        String(url).endsWith('/api/leads') && options && options.method === 'POST',
    );
    expect(call).toBeTruthy();
    const body = JSON.parse(String(call[1].body));
    expect(body).toMatchObject({
      email: 'buyer@example.com',
      reportPublicId: 'abc123def456ghi789jkl0',
      source: 'price_alerts',
    });
  });

  it('shows a not-found state without leaking internals', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: { code: 'NOT_FOUND', message: 'Report not found.' } }, 404),
      ),
    );
    renderDashboard();

    expect(await screen.findByText('Report not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create an analysis/i })).toBeInTheDocument();
  });
});
