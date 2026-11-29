// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { KpiResult } from '@/features/overview/overview.types';
import { AnalyticsBreakdownCard } from './analytics-breakdown-card';

afterEach(() => {
  cleanup();
});

const DEMOGRAPHIC_KPI: KpiResult = {
  code: 'AUD-001',
  name: 'Demographic Distribution',
  value: 100,
  unit: 'percent',
  status: 'OK',
  breakdown: [
    { key: 'FEMALE', label: 'Femme', count: 60, percent: 60, known: true },
    { key: 'MALE', label: 'Homme', count: 40, percent: 40, known: true },
  ],
};

describe('AnalyticsBreakdownCard', () => {
  it('renders the API percentages and counts without recalculating them', () => {
    render(
      <AnalyticsBreakdownCard
        kpi={DEMOGRAPHIC_KPI}
        title="Répartition démographique"
        description="Répartition fournie par l’API."
        metric="percent"
      />,
    );

    expect(screen.getByRole('heading', { name: 'Répartition démographique' })).toBeTruthy();
    expect(screen.getByText(/Femme : 60,00\s*%/)).toBeTruthy();

    const table = screen.getByRole('table', { name: 'Répartition démographique' });

    expect(within(table).getByText('Femme')).toBeTruthy();
    expect(within(table).getByText(/60,00\s*%/)).toBeTruthy();
    expect(within(table).getByText(/40,00\s*%/)).toBeTruthy();
  });

  it('shows the API N/A reason instead of a zero when the KPI is unavailable', () => {
    render(
      <AnalyticsBreakdownCard
        kpi={{
          code: 'AUD-003',
          name: 'Registration Source Distribution',
          value: null,
          unit: 'percent',
          status: 'N_A',
          reason: 'NO_KNOWN_VALUES',
        }}
        title="Sources d’inscription"
        description="Répartition fournie par l’API."
        metric="percent"
      />,
    );

    expect(screen.getByText('Aucune répartition disponible')).toBeTruthy();
    expect(screen.getByText('Aucune valeur renseignée')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
