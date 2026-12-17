import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import LandingPage from './LandingPage.jsx';

function renderPage() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe('LandingPage', () => {
  it('renders the hero and an explicitly labeled illustrative sample', () => {
    renderPage();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /your llm bill is hiding four savings levers/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Illustrative example')).toBeInTheDocument();
    expect(screen.getByText('Sample data — not your results')).toBeInTheDocument();
    expect(screen.getByText('$4,820')).toBeInTheDocument();
    expect(screen.getByText('$3,410')).toBeInTheDocument();
  });

  it('routes both entry points to the workspace analyzer', () => {
    renderPage();

    const manual = screen.getAllByRole('link', { name: /analyze a workload/i })[0];
    expect(manual).toHaveAttribute('href', '/app/new');

    const plainEnglish = screen.getAllByRole('link', {
      name: /describe it in plain english/i,
    })[0];
    expect(plainEnglish).toHaveAttribute('href', '/app/new/describe');
  });

  it('keeps the Meterline assumption visible and labeled', () => {
    renderPage();
    expect(screen.getAllByText(/assignment assumption/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/estimates are not guarantees/i).length).toBeGreaterThan(0);
  });
});
