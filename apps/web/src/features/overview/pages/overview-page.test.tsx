// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { useSessionStore } from '@/stores/session.store';
import {
  AUTH_USER,
  ME_RESPONSE,
  ORGANIZATION_ALPHA,
  ORGANIZATION_BETA,
} from '@/test/auth-fixtures';
import { EVENTS_RESPONSE, OVERVIEW_RESPONSE, REVENUE_RESPONSE } from '@/test/overview-fixtures';
import { overviewKeys } from '../utils/overview-keys';
import { OverviewPage } from './overview-page';

const apiMocks = vi.hoisted(() => ({
  fetchOverview: vi.fn(),
  fetchRevenue: vi.fn(),
  fetchEvents: vi.fn(),
}));

vi.mock('../api/overview.api', () => ({
  overviewApi: apiMocks,
  createOverviewApi: vi.fn(() => apiMocks),
}));

const DAY_MS = 86_400_000;

function LocationProbe() {
  const location = useLocation();

  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

function renderPage(initialEntry = '/overview') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false },
    },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/overview"
            element={
              <>
                <OverviewPage />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { queryClient };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((nextResolve) => {
    resolve = nextResolve;
  });

  return { promise, resolve };
}

beforeEach(() => {
  useSessionStore.getState().markAuthenticated(ME_RESPONSE);
  apiMocks.fetchOverview.mockResolvedValue(OVERVIEW_RESPONSE);
  apiMocks.fetchRevenue.mockResolvedValue(REVENUE_RESPONSE);
  apiMocks.fetchEvents.mockResolvedValue(EVENTS_RESPONSE);
});

afterEach(() => {
  cleanup();
  useSessionStore.getState().markUnauthenticated();
});

describe('OverviewPage', () => {
  it('loads the default 30-day period and renders real KPI and event data', async () => {
    renderPage();

    await screen.findByText('Inscriptions confirmées');

    const overviewParams = apiMocks.fetchOverview.mock.calls[0]?.[0];
    const revenueParams = apiMocks.fetchRevenue.mock.calls[0]?.[0];

    expect(overviewParams).toMatchObject({ comparePrevious: false });
    expect(new Date(overviewParams.to).getTime() - new Date(overviewParams.from).getTime()).toBe(
      30 * DAY_MS,
    );
    expect(revenueParams).toEqual({
      from: overviewParams.from,
      to: overviewParams.to,
    });
    expect(apiMocks.fetchEvents).toHaveBeenCalledWith(
      { limit: 6, cursor: undefined, sort: '-startAt' },
      expect.any(AbortSignal),
    );

    const confirmedCard = screen.getByText('Inscriptions confirmées').closest('article');
    const unavailableCard = screen.getByText('Taux de confirmation').closest('article');

    expect(confirmedCard?.textContent).toContain('0');
    expect(confirmedCard?.textContent).not.toContain('N/A');
    expect(unavailableCard?.textContent).toContain('N/A');
    expect(unavailableCard?.textContent).toContain('Dénominateur nul');
    const comparisonCard = screen.getByText('Participants uniques').closest('article');

    expect(comparisonCard?.textContent).toContain('Période précédente : 10');
    expect(comparisonCard?.textContent).toContain('En hausse de 20,00');
    expect(screen.getByText('2 événements inclus')).toBeTruthy();
    expect(screen.getByText('Salon Alpha')).toBeTruthy();
    expect(screen.getByText('Atelier Beta')).toBeTruthy();
  });

  it('synchronizes preset and comparison filters with the URL and requests their parameters', async () => {
    renderPage('/overview?period=7d&compare=previous');

    await screen.findByText('Inscriptions confirmées');

    const initialParams = apiMocks.fetchOverview.mock.calls[0]?.[0];

    expect(initialParams).toMatchObject({ comparePrevious: true });
    expect(new Date(initialParams.to).getTime() - new Date(initialParams.from).getTime()).toBe(
      7 * DAY_MS,
    );
    expect(
      screen.getByRole('button', { name: '7 derniers jours' }).getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: '90 derniers jours' }));

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toContain('?period=90d&compare=previous');
    });
    await waitFor(() => {
      const latest = apiMocks.fetchOverview.mock.calls.at(-1)?.[0];
      expect(new Date(latest.to).getTime() - new Date(latest.from).getTime()).toBe(90 * DAY_MS);
    });

    fireEvent.click(screen.getByLabelText('Comparer à la période précédente'));

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toBe('/overview?period=90d');
    });
    await waitFor(() => {
      expect(apiMocks.fetchOverview.mock.calls.at(-1)?.[0]).toMatchObject({
        comparePrevious: false,
      });
    });
  });

  it('applies a custom date range through the URL', async () => {
    renderPage();
    await screen.findByText('Inscriptions confirmées');

    fireEvent.click(screen.getByRole('button', { name: 'Personnalisée' }));
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('Au'), { target: { value: '2026-11-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toBe(
        '/overview?period=custom&from=2026-11-01&to=2026-11-10',
      );
    });
    await waitFor(() => {
      const params = apiMocks.fetchOverview.mock.calls.at(-1)?.[0];
      const from = new Date(params.from);
      const to = new Date(params.to);

      expect(from.getDate()).toBe(1);
      expect(to.getDate()).toBe(11);
      expect(to.getHours()).toBe(0);
    });
  });

  it('warns and falls back to 30 days for an invalid custom URL', async () => {
    renderPage('/overview?period=custom&from=invalid&to=2026-11-10');

    await screen.findByText('Inscriptions confirmées');

    expect(screen.getByText(/période personnalisée est incomplète ou invalide/i)).toBeTruthy();
    const params = apiMocks.fetchOverview.mock.calls[0]?.[0];
    expect(new Date(params.to).getTime() - new Date(params.from).getTime()).toBe(30 * DAY_MS);
  });

  it('shows loading skeletons while the dashboard requests are pending', async () => {
    const overview = deferred<typeof OVERVIEW_RESPONSE>();
    const revenue = deferred<typeof REVENUE_RESPONSE>();
    const events = deferred<typeof EVENTS_RESPONSE>();

    apiMocks.fetchOverview.mockReturnValue(overview.promise);
    apiMocks.fetchRevenue.mockReturnValue(revenue.promise);
    apiMocks.fetchEvents.mockReturnValue(events.promise);

    renderPage();

    expect(screen.getByLabelText('Chargement des indicateurs')).toBeTruthy();
    expect(screen.getByLabelText('Chargement des graphiques')).toBeTruthy();
    expect(screen.getByText('Chargement des événements…')).toBeTruthy();

    await act(async () => {
      overview.resolve(OVERVIEW_RESPONSE);
      revenue.resolve(REVENUE_RESPONSE);
      events.resolve(EVENTS_RESPONSE);
      await Promise.all([overview.promise, revenue.promise, events.promise]);
    });
  });

  it('shows a retryable overview error and recovers after retry', async () => {
    apiMocks.fetchOverview
      .mockRejectedValueOnce(
        new ApiError({ status: 500, code: 'INTERNAL_ERROR', title: 'Internal error' }),
      )
      .mockResolvedValue(OVERVIEW_RESPONSE);

    renderPage();

    expect((await screen.findByRole('alert')).textContent).toContain('Indicateurs indisponibles');
    expect(screen.getByRole('alert').textContent).toContain('temporairement indisponible');

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    await screen.findByText('Inscriptions confirmées');
    expect(apiMocks.fetchOverview).toHaveBeenCalledTimes(2);
  });

  it('isolates cached data and refetches when the active organization changes', async () => {
    const { queryClient } = renderPage();

    await screen.findByText('Inscriptions confirmées');
    expect(apiMocks.fetchOverview).toHaveBeenCalledTimes(1);

    act(() => {
      useSessionStore.getState().markAuthenticated({
        user: AUTH_USER,
        activeOrganization: ORGANIZATION_BETA,
        organizations: [ORGANIZATION_ALPHA, ORGANIZATION_BETA],
      });
    });

    await waitFor(() => {
      expect(apiMocks.fetchOverview).toHaveBeenCalledTimes(2);
    });

    const alphaParams = apiMocks.fetchOverview.mock.calls[0]?.[0];
    const betaParams = apiMocks.fetchOverview.mock.calls[1]?.[0];

    await waitFor(() => {
      expect(
        queryClient.getQueryData(overviewKeys.stats(ORGANIZATION_ALPHA.id, alphaParams)),
      ).toEqual(OVERVIEW_RESPONSE);
      expect(
        queryClient.getQueryData(overviewKeys.stats(ORGANIZATION_BETA.id, betaParams)),
      ).toEqual(OVERVIEW_RESPONSE);
    });
    expect(screen.getAllByText('Beta Conférences').length).toBeGreaterThan(0);
  });

  it('marks the events section as errored without hiding the KPI data', async () => {
    apiMocks.fetchEvents.mockRejectedValue(
      new ApiError({ status: 503, code: 'UNAVAILABLE', title: 'Unavailable' }),
    );

    renderPage();

    await screen.findByText('Inscriptions confirmées');
    const alerts = await screen.findAllByRole('alert');
    const eventsAlert = alerts.find((alert) =>
      alert.textContent?.includes('Événements indisponibles'),
    );

    expect(eventsAlert?.textContent).toContain('temporairement indisponible');
    expect(screen.getByText('Inscriptions confirmées')).toBeTruthy();
  });
});
