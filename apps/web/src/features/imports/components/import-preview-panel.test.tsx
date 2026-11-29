// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportPreviewPanel } from './import-preview-panel';
import type { ImportPreviewResult } from '../imports.types';

afterEach(() => {
  cleanup();
});

const PREVIEW: ImportPreviewResult = {
  type: 'PARTICIPANTS',
  delimiter: ';',
  columns: ['first_name', 'last_name', 'email'],
  totalRows: 10,
  validRows: 7,
  invalidRows: 3,
  duplicateRows: 9,
  duplicateCheckLimited: true,
  headerErrors: [],
  errors: [
    {
      rowNumber: 4,
      column: 'email',
      code: 'INVALID_EMAIL',
      message: 'Invalid email address.',
    },
  ],
  truncated: true,
  sampleRows: [
    {
      rowNumber: 2,
      values: {
        first_name: 'Ada',
        last_name: 'Lovelace',
        email: 'ada@example.com',
      },
    },
  ],
};

describe('ImportPreviewPanel', () => {
  it('renders backend counts without recalculating them', () => {
    const onConfirm = vi.fn();

    render(<ImportPreviewPanel preview={PREVIEW} onConfirm={onConfirm} />);

    expect(screen.getByText(/Point-virgule/)).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
    expect(
      screen.getByText(/La détection de doublons est limitée aux 50 premières lignes valides/),
    ).toBeTruthy();
    expect(
      screen.getByText('Liste limitée aux 100 premières erreurs retournées par le serveur.'),
    ).toBeTruthy();
    expect(screen.getByText('ada@example.com')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Confirmer l’import/ })).toBeTruthy();
  });

  it('disables confirmation when the header is invalid', () => {
    render(
      <ImportPreviewPanel
        preview={{
          ...PREVIEW,
          headerErrors: [{ column: 'ticket', code: 'MISSING_COLUMN', message: 'Missing column.' }],
        }}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText(/En-tête invalide/)).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /Confirmer l’import/ }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
