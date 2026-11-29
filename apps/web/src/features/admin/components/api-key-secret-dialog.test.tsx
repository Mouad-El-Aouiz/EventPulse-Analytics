// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiKeySecretDialog } from './api-key-secret-dialog';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ApiKeySecretDialog', () => {
  it('shows the one-time secret with a non-retrievable warning', () => {
    render(<ApiKeySecretDialog keyName="Ingestion" secret="epk_abcdef_secret" onClose={vi.fn()} />);

    expect((screen.getByLabelText('Secret de la clé') as HTMLInputElement).value).toBe(
      'epk_abcdef_secret',
    );
    expect(screen.getByText(/Ce secret ne sera plus jamais affiché/)).toBeTruthy();
  });

  it('copies the secret without persisting it locally', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<ApiKeySecretDialog keyName="Ingestion" secret="epk_abcdef_secret" onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Copier/ }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('epk_abcdef_secret');
    });
    expect(screen.getByRole('button', { name: /Copié/ })).toBeTruthy();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('closes from the acknowledgement button', () => {
    const onClose = vi.fn();

    render(<ApiKeySecretDialog keyName="Ingestion" secret="epk_abcdef_secret" onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'J’ai enregistré la clé' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
