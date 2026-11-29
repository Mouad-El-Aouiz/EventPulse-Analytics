// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, ApiNetworkError } from '@/lib/api/errors';
import type { LoginCredentials } from '../auth.types';
import { LoginForm } from './login-form';

function renderForm(login: (credentials: LoginCredentials) => Promise<void>, onSuccess = vi.fn()) {
  render(<LoginForm login={login} onSuccess={onSuccess} />);

  return { onSuccess };
}

function fillCredentials(email = 'alice@example.com', password = 'secret') {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: password } });
}

afterEach(() => {
  cleanup();
});

describe('LoginForm', () => {
  it('shows inline validation errors and does not call the API for empty fields', () => {
    const login = vi.fn(async () => undefined);
    renderForm(login);

    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(screen.getByText('L’email est requis.')).toBeTruthy();
    expect(screen.getByText('Le mot de passe est requis.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it('submits normalized credentials and redirects after a successful login', async () => {
    const login = vi.fn(async () => undefined);
    const { onSuccess } = renderForm(login);

    fillCredentials('  Alice@Example.COM ', 'secret');
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith({
        email: 'alice@example.com',
        password: 'secret',
      });
    });
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the backend authentication error without navigating', async () => {
    const login = vi.fn(async () => {
      throw new ApiError({
        status: 401,
        code: 'AUTH_INVALID_CREDENTIALS',
        title: 'Invalid credentials',
      });
    });
    const { onSuccess } = renderForm(login);

    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Email ou mot de passe incorrect.',
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('shows a retryable message on network failure', async () => {
    const login = vi.fn(async () => {
      throw new ApiNetworkError();
    });
    renderForm(login);

    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Impossible de joindre le serveur',
    );
  });

  it('disables the submit button while the login request is pending', async () => {
    let resolveLogin!: () => void;
    const login = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLogin = resolve;
        }),
    );
    renderForm(login);

    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

    const button = screen.getByRole('button', { name: 'Connexion…' });

    expect(button).toHaveProperty('disabled', true);
    fireEvent.click(button);
    expect(login).toHaveBeenCalledTimes(1);

    resolveLogin();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Se connecter' })).toHaveProperty(
        'disabled',
        false,
      );
    });
  });
});
