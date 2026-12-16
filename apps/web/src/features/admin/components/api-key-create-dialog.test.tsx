// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiKeyCreateDialog } from './api-key-create-dialog';

afterEach(cleanup);

describe('ApiKeyCreateDialog', () => {
  it('describes API keys as administrative and does not imply machine ingestion', () => {
    render(
      <ApiKeyCreateDialog isSubmitting={false} error={null} onSubmit={vi.fn()} onClose={vi.fn()} />,
    );

    expect(screen.getByText(/aucune authentification machine externe/i)).toBeTruthy();
    expect(screen.getByText(/aucune route machine externe/i)).toBeTruthy();
  });

  it('submits a valid administrative API key payload', () => {
    const onSubmit = vi.fn();

    render(
      <ApiKeyCreateDialog
        isSubmitting={false}
        error={null}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nom de la clé/), {
      target: { value: 'Clé administrative' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la clé' }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Clé administrative',
      scopes: ['ingestion:write'],
    });
  });
});
