// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { KpiResult } from '../overview.types';
import { KpiCard } from './kpi-card';

function renderCard(kpi: KpiResult) {
  render(<KpiCard kpi={kpi} />);

  return screen.getByRole('article');
}

afterEach(() => {
  cleanup();
});

describe('KpiCard', () => {
  it('renders a real zero count without replacing it with N/A', () => {
    const card = renderCard({
      code: 'REG-001',
      name: 'Inscriptions confirmées',
      value: 0,
      unit: 'count',
      status: 'OK',
    });

    expect(card.textContent).toContain('Inscriptions confirmées');
    expect(card.textContent).toContain('0');
    expect(card.textContent).not.toContain('N/A');
  });

  it('renders a zero amount with its euro unit', () => {
    const card = renderCard({
      code: 'REV-004',
      name: 'Remboursements',
      value: 0,
      unit: 'EUR',
      status: 'OK',
    });

    expect(card.textContent).toMatch(/0,00\s*€/);
  });

  it('renders N/A with the backend reason instead of a zero value', () => {
    const card = renderCard({
      code: 'REG-002',
      name: 'Taux de confirmation',
      value: null,
      unit: 'percent',
      status: 'N_A',
      reason: 'ZERO_DENOMINATOR',
    });

    expect(card.textContent).toContain('N/A');
    expect(card.textContent).toContain('Dénominateur nul');
    expect(card.textContent).not.toContain('0,00');
  });

  it('renders the previous value and an upward variation from the API', () => {
    const card = renderCard({
      code: 'PAR-001',
      name: 'Participants uniques',
      value: 12,
      unit: 'count',
      status: 'OK',
      comparison: { value: 10, delta: 20, status: 'OK' },
    });

    expect(card.textContent).toContain('Période précédente : 10');
    expect(card.textContent).toContain('En hausse de 20,00');
  });

  it('renders a stable comparison without a misleading direction', () => {
    const card = renderCard({
      code: 'PAR-001',
      name: 'Participants uniques',
      value: 12,
      unit: 'count',
      status: 'OK',
      comparison: { value: 12, delta: 0, status: 'OK' },
    });

    expect(card.textContent).toContain('Stable');
    expect(card.textContent).not.toContain('En hausse');
    expect(card.textContent).not.toContain('En baisse');
  });

  it('renders an unavailable comparison and omits the footer when no comparison exists', () => {
    const unavailableComparison = renderCard({
      code: 'PAR-001',
      name: 'Participants uniques',
      value: 12,
      unit: 'count',
      status: 'OK',
      comparison: { value: null, delta: null, status: 'N_A' },
    });

    expect(unavailableComparison.textContent).toContain('Période précédente : N/A');
    expect(unavailableComparison.textContent).toContain('Variation non calculable');

    cleanup();

    const withoutComparison = renderCard({
      code: 'REG-001',
      name: 'Inscriptions confirmées',
      value: 4,
      unit: 'count',
      status: 'OK',
    });

    expect(withoutComparison.textContent).not.toContain('Période précédente');
  });
});
