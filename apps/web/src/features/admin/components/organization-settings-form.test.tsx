// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrganizationView } from '@/features/organizations/organizations.types';
import { OrganizationSettingsForm } from './organization-settings-form';

afterEach(() => {
  cleanup();
});

const ORGANIZATION: OrganizationView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'EventPulse',
  slug: 'eventpulse',
  timezone: 'Europe/Paris',
  currency: 'EUR',
  exportRetentionDays: 30,
  role: 'OWNER',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function renderForm(role: 'OWNER' | 'ADMIN' = 'OWNER') {
  const onSubmit = vi.fn();

  render(
    <OrganizationSettingsForm
      organization={ORGANIZATION}
      actorRole={role}
      isSubmitting={false}
      submitError={null}
      onSubmit={onSubmit}
    />,
  );

  return { onSubmit };
}

describe('OrganizationSettingsForm', () => {
  it('lets an administrator change the name without sending the owner-only slug', () => {
    const { onSubmit } = renderForm('ADMIN');

    expect((screen.getByLabelText(/^Slug/) as HTMLInputElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/^Nom/), {
      target: { value: 'Nouvelle organisation' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Nouvelle organisation' });
  });

  it('sends slug, timezone and retention changes for an owner', () => {
    const { onSubmit } = renderForm('OWNER');

    fireEvent.change(screen.getByLabelText(/^Slug/), {
      target: { value: 'eventpulse-analytics' },
    });
    fireEvent.change(screen.getByLabelText(/^Fuseau horaire/), {
      target: { value: 'Africa/Casablanca' },
    });
    fireEvent.change(screen.getByLabelText(/^Rétention des exports/), {
      target: { value: '90' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(onSubmit).toHaveBeenCalledWith({
      slug: 'eventpulse-analytics',
      timezone: 'Africa/Casablanca',
      exportRetentionDays: 90,
    });
  });

  it('blocks invalid values before calling the API', () => {
    const { onSubmit } = renderForm('OWNER');

    fireEvent.change(screen.getByLabelText(/^Slug/), {
      target: { value: 'Slug Invalide' },
    });
    fireEvent.change(screen.getByLabelText(/^Fuseau horaire/), {
      target: { value: 'Mars/Olympus' },
    });
    fireEvent.change(screen.getByLabelText(/^Rétention des exports/), {
      target: { value: '0' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Utilisez uniquement des minuscules, des chiffres et des tirets simples.'),
    ).toBeTruthy();
    expect(
      screen.getByText('Indiquez un fuseau IANA valide, par exemple Europe/Paris.'),
    ).toBeTruthy();
    expect(screen.getByText('La durée doit être comprise entre 1 et 365 jours.')).toBeTruthy();
  });

  it('disables saving while no field has changed', () => {
    renderForm('OWNER');

    expect(
      (screen.getByRole('button', { name: 'Enregistrer les modifications' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
