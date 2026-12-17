import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import ReportsPage from './ReportsPage.jsx';
import { clearReports, recordReport } from '../../lib/reportHistory.js';

const publicId = 'qaReport_4f8a2c9d1e6b';

const report = {
  publicId,
  createdAt: '2026-12-16T10:00:00.000Z',
  baselineMonthlyCost: 4820,
  optimizedMonthlyCost: 3410,
  monthlySavings: 1410,
  annualSavings: 16920,
  savingsPercentage: 29.3,
  levers: { routing: 520, downgrade: 180, caching: 310, batch: 240, meterline: 160 },
  lines: [
    { displayName: 'GPT-6.2 Sol' },
    { displayName: 'Claude Sonnet 5' },
    { displayName: 'Gemini 3 Pro' },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter>
      <ReportsPage />
    </MemoryRouter>,
  );
}

describe('ReportsPage', () => {
  beforeEach(() => {
    clearReports();
  });

  it('shows the empty state when this browser has no saved reports', () => {
    renderPage();

    expect(screen.getByText('No saved reports')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /new analysis/i })).toHaveAttribute(
      'href',
      '/app/new',
    );
  });

  it('lists a saved analysis with its local summary and public link', () => {
    recordReport(report, 'manual');
    renderPage();

    expect(
      screen.getByRole('heading', { name: /saved reports/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('qaReport').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$1,410.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('29.3%').length).toBeGreaterThan(0);
    const openLinks = screen.getAllByRole('link', { name: /open report qaReport/i });
    expect(openLinks[0]).toHaveAttribute('href', `/report/${publicId}`);
    expect(
      screen.getAllByRole('button', { name: /copy public link for report qaReport/i }).length,
    ).toBeGreaterThan(0);
  });
});
