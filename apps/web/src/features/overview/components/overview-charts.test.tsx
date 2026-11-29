// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnalyticsResponse } from '../overview.types';
import { EMPTY_REVENUE_RESPONSE, REVENUE_RESPONSE } from '@/test/overview-fixtures';
import { OverviewCharts } from './overview-charts';

afterEach(() => {
  cleanup();
});

function renderCharts(
  data: AnalyticsResponse | undefined,
  overrides: Partial<Parameters<typeof OverviewCharts>[0]> = {},
) {
  const onRetry = vi.fn();

  render(
    <OverviewCharts
      data={data}
      isPending={false}
      isError={false}
      errorMessage="Erreur de chargement"
      isRetrying={false}
      onRetry={onRetry}
      {...overrides}
    />,
  );

  return { onRetry };
}

describe('OverviewCharts', () => {
  it('renders revenue and transaction tables from API values without recalculating them', () => {
    renderCharts(REVENUE_RESPONSE);

    const revenueTable = screen.getByRole('table', { name: 'Revenus bruts par type' });

    expect(within(revenueTable).getByText('Billets')).toBeTruthy();
    expect(within(revenueTable).getByText(/1\s000,00\s*€/)).toBeTruthy();
    expect(within(revenueTable).getByText(/250,50\s*€/)).toBeTruthy();

    const transactionTable = screen.getByRole('table', { name: 'Transactions par statut' });

    expect(within(transactionTable).getByText('En attente')).toBeTruthy();
    expect(within(transactionTable).getByText('Payée')).toBeTruthy();
    expect(within(transactionTable).getByText('Remboursée')).toBeTruthy();
  });

  it('shows empty states when the API has no revenue or transaction data', () => {
    renderCharts(EMPTY_REVENUE_RESPONSE);

    expect(screen.getByText('Aucune donnée de revenus')).toBeTruthy();
    expect(screen.getAllByText('Aucune transaction').length).toBeGreaterThan(0);
    expect(screen.queryByRole('table', { name: 'Revenus bruts par type' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Transactions par statut' })).toBeNull();
  });

  it('keeps a chart with partial data and marks the missing series as N/A', () => {
    const partial: AnalyticsResponse = {
      ...REVENUE_RESPONSE,
      kpis: [
        {
          code: 'REV-001',
          name: 'Revenus billets',
          value: 1000,
          unit: 'EUR',
          status: 'OK',
        },
        {
          code: 'REV-002',
          name: 'Revenus stands',
          value: null,
          unit: 'EUR',
          status: 'N_A',
          reason: 'NO_VALUED_RESERVATIONS',
        },
      ],
    };

    renderCharts(partial);

    const table = screen.getByRole('table', { name: 'Revenus bruts par type' });

    expect(within(table).getByText('Billets')).toBeTruthy();
    expect(within(table).getByText(/N\/A\s—\sAucune réservation valorisée/)).toBeTruthy();
    expect(screen.getAllByText('Aucune transaction').length).toBeGreaterThan(0);
  });

  it('renders the loading skeleton while revenue data is pending', () => {
    renderCharts(undefined, { isPending: true });

    expect(screen.getByLabelText('Chargement des graphiques')).toBeTruthy();
  });

  it('renders a retryable error with the provided message', () => {
    const { onRetry } = renderCharts(undefined, {
      isError: true,
      errorMessage: 'Les données de répartition sont indisponibles.',
    });

    expect(screen.getByRole('alert').textContent).toContain(
      'Les données de répartition sont indisponibles.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
