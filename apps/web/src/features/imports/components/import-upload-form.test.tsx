// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportUploadForm, type ImportEventOption } from './import-upload-form';
import type { ImportPreviewResult } from '../imports.types';

afterEach(() => {
  cleanup();
});

const EVENT_ID = '22222222-2222-4222-8222-222222222222';

const EVENTS: ImportEventOption[] = [
  {
    id: EVENT_ID,
    name: 'Salon Tech',
    startAt: '2026-01-15T09:00:00.000Z',
    status: 'COMPLETED',
  },
];

const PREVIEW: ImportPreviewResult = {
  type: 'PARTICIPANTS',
  delimiter: ',',
  columns: ['first_name', 'last_name', 'email'],
  totalRows: 2,
  validRows: 2,
  invalidRows: 0,
  duplicateRows: 0,
  duplicateCheckLimited: false,
  headerErrors: [],
  errors: [],
  truncated: false,
  sampleRows: [],
};

function csvFile(): File {
  return new File(
    ['first_name,last_name,email\nAda,Lovelace,ada@example.com\n'],
    'participants.csv',
    {
      type: 'text/csv',
    },
  );
}

function renderForm(
  overrides: {
    preview?: ImportPreviewResult | null;
    isEventManager?: boolean;
  } = {},
) {
  const onPreview = vi.fn();
  const onConfirm = vi.fn();
  const onResetPreview = vi.fn();

  render(
    <ImportUploadForm
      events={EVENTS}
      eventsLoading={false}
      eventsError={null}
      isEventManager={overrides.isEventManager ?? false}
      preview={overrides.preview ?? null}
      previewError={null}
      isPreviewing={false}
      submitError={null}
      isSubmitting={false}
      onPreview={onPreview}
      onConfirm={onConfirm}
      onResetPreview={onResetPreview}
    />,
  );

  return { onPreview, onConfirm, onResetPreview };
}

describe('ImportUploadForm', () => {
  it('submits a preview with the selected CSV file', () => {
    const { onPreview, onResetPreview } = renderForm();
    const file = csvFile();

    fireEvent.change(screen.getByLabelText('Fichier CSV'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyser le fichier/ }));

    expect(onPreview).toHaveBeenCalledWith({
      file,
      fields: { type: 'PARTICIPANTS', duplicateStrategy: 'SKIP' },
    });
    expect(onResetPreview).toHaveBeenCalled();
  });

  it('blocks a registrations import without an event', () => {
    const { onPreview } = renderForm();

    fireEvent.change(screen.getByLabelText('Type d’import'), {
      target: { value: 'REGISTRATIONS' },
    });
    fireEvent.change(screen.getByLabelText('Fichier CSV'), {
      target: { files: [csvFile()] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyser le fichier/ }));

    expect(screen.getByText('Un événement est obligatoire pour ce type d’import.')).toBeTruthy();
    expect(onPreview).not.toHaveBeenCalled();
  });

  it('confirms the import only with a valid file and event', () => {
    const { onConfirm } = renderForm({ preview: PREVIEW });

    fireEvent.change(screen.getByLabelText('Événement (optionnel)'), {
      target: { value: EVENT_ID },
    });
    fireEvent.change(screen.getByLabelText('Fichier CSV'), {
      target: { files: [csvFile()] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirmer l’import/ }));

    expect(onConfirm).toHaveBeenCalledWith({
      file: expect.any(File),
      fields: {
        type: 'PARTICIPANTS',
        duplicateStrategy: 'SKIP',
        eventId: EVENT_ID,
      },
    });
  });

  it('requires an event for an event manager', () => {
    const { onPreview } = renderForm({ isEventManager: true });

    fireEvent.change(screen.getByLabelText('Fichier CSV'), {
      target: { files: [csvFile()] },
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyser le fichier/ }));

    expect(
      screen.getByText('Sélectionnez l’événement auquel cet import est rattaché.'),
    ).toBeTruthy();
    expect(onPreview).not.toHaveBeenCalled();
  });
});
