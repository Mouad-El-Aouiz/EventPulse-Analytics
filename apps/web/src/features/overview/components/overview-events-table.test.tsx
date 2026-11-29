// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENT_ONE, EVENT_TWO } from '@/test/overview-fixtures';
import { OverviewEventsTable } from './overview-events-table';

function renderTable(overrides: Partial<Parameters<typeof OverviewEventsTable>[0]> = {}) {
  const onRetry = vi.fn();
  const onLoadMore = vi.fn();

  render(
    <OverviewEventsTable
      events={[]}
      isPending={false}
      isError={false}
      errorMessage="Erreur de chargement"
      isRetrying={false}
      isFetchingNextPage={false}
      isFetchNextPageError={false}
      hasNextPage={false}
      onRetry={onRetry}
      onLoadMore={onLoadMore}
      {...overrides}
    />,
  );

  return { onRetry, onLoadMore };
}

afterEach(() => {
  cleanup();
});

describe('OverviewEventsTable', () => {
  it('shows a loading skeleton', () => {
    renderTable({ isPending: true });

    expect(screen.getByText('Chargement des événements…')).toBeTruthy();
    expect(screen.getByLabelText('Chargement des événements')).toBeTruthy();
  });

  it('shows a retryable error', () => {
    const { onRetry } = renderTable({
      isError: true,
      errorMessage: 'La liste est momentanément indisponible.',
    });

    expect(screen.getByRole('alert').textContent).toContain(
      'La liste est momentanément indisponible.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows an explicit empty state', () => {
    renderTable();

    expect(screen.getByText('Aucun événement accessible')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('renders real event fields without fabricated per-event metrics or links', () => {
    renderTable({ events: [EVENT_ONE, EVENT_TWO] });

    const table = screen.getByRole('table', {
      name: 'Événements récents de l’organisation active',
    });

    expect(within(table).getByText('Salon Alpha')).toBeTruthy();
    expect(within(table).getByText('Paris')).toBeTruthy();
    expect(within(table).getByText('Salon professionnel')).toBeTruthy();
    expect(within(table).getByText('Publié')).toBeTruthy();
    expect(within(table).getByText('Atelier Beta')).toBeTruthy();
    expect(within(table).getByText('Lieu non renseigné')).toBeTruthy();
    expect(within(table).getByText('Atelier')).toBeTruthy();
    expect(within(table).getByText('Brouillon')).toBeTruthy();
    expect(within(table).getByText(/12 oct\.\s2026/)).toBeTruthy();
    expect(within(table).queryByRole('link')).toBeNull();
    expect(
      screen.getByText(/Les inscriptions et participants par événement ne sont pas exposés/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Charger plus' })).toBeNull();
    expect(screen.getByText('Tous les événements accessibles sont affichés.')).toBeTruthy();
  });

  it('loads the next cursor page and disables the control while loading', () => {
    const { onLoadMore } = renderTable({
      events: [EVENT_ONE],
      hasNextPage: true,
      isFetchingNextPage: true,
    });

    const button = screen.getByRole('button', { name: 'Chargement…' });

    expect(button).toHaveProperty('disabled', true);
    fireEvent.click(button);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('requests the next page from the load-more control', () => {
    const { onLoadMore } = renderTable({ events: [EVENT_ONE], hasNextPage: true });

    fireEvent.click(screen.getByRole('button', { name: 'Charger plus' }));

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('reports a next-page failure without discarding loaded rows', () => {
    renderTable({
      events: [EVENT_ONE],
      hasNextPage: true,
      isFetchNextPageError: true,
    });

    expect(screen.getByText('Salon Alpha')).toBeTruthy();
    expect(screen.getByText(/Les événements suivants n’ont pas pu être chargés/)).toBeTruthy();
  });
});
