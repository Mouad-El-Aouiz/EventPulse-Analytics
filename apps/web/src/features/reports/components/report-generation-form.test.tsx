// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportGenerationForm, type ReportEventOption } from './report-generation-form';
import type { ReportCatalogEntry } from '../reports.types';

afterEach(() => {
  cleanup();
});

const CATALOG: ReportCatalogEntry[] = [
  {
    code: 'FINANCIAL',
    name: 'Financier',
    description: 'Revenus et remboursements.',
    formats: ['CSV', 'XLSX', 'PDF'],
  },
  {
    code: 'EVENT_COMPARISON',
    name: 'Comparaison inter-événements',
    description: 'Comparaison des KPI entre plusieurs événements.',
    formats: ['CSV', 'XLSX', 'PDF'],
  },
];

const EVENTS: ReportEventOption[] = [
  {
    id: 'event-1',
    name: 'Salon Tech',
    startAt: '2026-01-15T09:00:00.000Z',
    status: 'COMPLETED',
  },
  {
    id: 'event-2',
    name: 'Conférence Data',
    startAt: '2026-02-10T09:00:00.000Z',
    status: 'PUBLISHED',
  },
];

function renderForm() {
  const onSubmit = vi.fn();

  render(
    <ReportGenerationForm
      catalog={CATALOG}
      events={EVENTS}
      eventsLoading={false}
      eventsError={null}
      isSubmitting={false}
      submitError={null}
      onSubmit={onSubmit}
    />,
  );

  return { onSubmit };
}

describe('ReportGenerationForm', () => {
  it('blocks an inter-event comparison until two events are selected', () => {
    const { onSubmit } = renderForm();

    fireEvent.change(screen.getByLabelText('Type de rapport'), {
      target: { value: 'EVENT_COMPARISON' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Lancer l’export/ }));

    expect(
      screen.getByText('La comparaison inter-événements nécessite au moins deux événements.'),
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText(/Salon Tech/));
    fireEvent.click(screen.getByLabelText(/Conférence Data/));
    fireEvent.click(screen.getByRole('button', { name: /Lancer l’export/ }));

    expect(onSubmit).toHaveBeenCalledWith({
      reportType: 'EVENT_COMPARISON',
      format: 'CSV',
      parameters: { eventIds: ['event-1', 'event-2'] },
    });
  });

  it('rejects a period with only one bound without calling the API', () => {
    const { onSubmit } = renderForm();

    fireEvent.change(screen.getByLabelText('Du'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Lancer l’export/ }));

    expect(
      screen.getByText('Renseignez les deux dates de période, ou laissez-les vides.'),
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the selected scope filters and period', () => {
    const { onSubmit } = renderForm();

    fireEvent.click(screen.getByLabelText(/Salon Tech/));
    fireEvent.change(screen.getByLabelText('Type d’événement'), {
      target: { value: 'CONFERENCE' },
    });
    fireEvent.change(screen.getByLabelText('Mode analytique'), {
      target: { value: 'historical' },
    });
    fireEvent.change(screen.getByLabelText('Du'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText('Au'), {
      target: { value: '2026-01-31' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Lancer l’export/ }));

    expect(onSubmit).toHaveBeenCalledWith({
      reportType: 'FINANCIAL',
      format: 'CSV',
      parameters: {
        eventIds: ['event-1'],
        eventType: 'CONFERENCE',
        mode: 'historical',
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-02-01T00:00:00.000Z',
      },
    });
  });
});
