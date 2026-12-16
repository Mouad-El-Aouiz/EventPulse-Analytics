// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import type { ParticipantView } from '../participants.types';
import { ParticipantMergeDialog } from './participant-merge-dialog';
import { useMergeParticipantsMutation, useParticipantSearchQuery } from '../hooks/use-participants';

vi.mock('../hooks/use-participants', () => ({
  useParticipantSearchQuery: vi.fn(),
  useMergeParticipantsMutation: vi.fn(),
}));

vi.mock('@/stores/notification.store', () => ({
  notifySuccess: vi.fn(),
}));

const SOURCE: ParticipantView = {
  id: '11111111-1111-4111-8111-111111111111',
  firstName: 'Alice',
  lastName: 'Source',
  email: 'alice.source@example.com',
  phone: null,
  country: null,
  region: null,
  city: null,
  birthYear: null,
  gender: null,
  anonymizedAt: null,
  erasedAt: null,
  mergedIntoParticipantId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const TARGET: ParticipantView = {
  ...SOURCE,
  id: '22222222-2222-4222-8222-222222222222',
  firstName: 'Bob',
  lastName: 'Target',
  email: 'bob.target@example.com',
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.mocked(useParticipantSearchQuery).mockReturnValue({
    data: [TARGET],
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as never);
});

describe('ParticipantMergeDialog', () => {
  it('requires a target participant before enabling merge', async () => {
    vi.mocked(useMergeParticipantsMutation).mockReturnValue({
      isPending: false,
      mutateAsync: vi.fn(),
    } as never);

    render(
      <ParticipantMergeDialog
        organizationId="org-1"
        participant={SOURCE}
        onClose={vi.fn()}
        onMerged={vi.fn()}
      />,
    );

    const mergeButton = screen.getByRole('button', { name: 'Fusionner définitivement' });
    expect((mergeButton as HTMLButtonElement).disabled).toBe(true);
  });

  it('maps financial-history errors to a clear merge message', async () => {
    const mutateAsync = vi.fn().mockRejectedValue(
      new ApiError({
        status: 409,
        code: 'PARTICIPANT_MERGE_FINANCIAL_HISTORY',
        title: 'Financial history',
      }),
    );
    vi.mocked(useMergeParticipantsMutation).mockReturnValue({
      isPending: false,
      mutateAsync,
    } as never);

    render(
      <ParticipantMergeDialog
        organizationId="org-1"
        participant={SOURCE}
        onClose={vi.fn()}
        onMerged={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Rechercher le participant cible'), {
      target: { value: 'Bob' },
    });

    await waitFor(() => {
      expect(screen.getByText('Bob Target')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Fusionner définitivement' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('historique financier');
    });
  });

  it('closes the merge result flow after a successful merge', async () => {
    const mutateAsync = vi.fn().mockResolvedValue(TARGET);
    const onMerged = vi.fn();
    vi.mocked(useMergeParticipantsMutation).mockReturnValue({
      isPending: false,
      mutateAsync,
    } as never);

    render(
      <ParticipantMergeDialog
        organizationId="org-1"
        participant={SOURCE}
        onClose={vi.fn()}
        onMerged={onMerged}
      />,
    );

    fireEvent.change(screen.getByLabelText('Rechercher le participant cible'), {
      target: { value: 'Bob' },
    });

    await waitFor(() => {
      expect(screen.getByText('Bob Target')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('radio'));
    fireEvent.click(screen.getByRole('button', { name: 'Fusionner définitivement' }));

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({
        sourceParticipantId: SOURCE.id,
        targetParticipantId: TARGET.id,
      });
      expect(onMerged).toHaveBeenCalledWith(TARGET.id);
    });
  });
});
