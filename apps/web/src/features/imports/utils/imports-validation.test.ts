import { describe, expect, it } from 'vitest';
import { buildImportSelection, type ImportDraft } from './imports-validation';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';

function csvFile(name = 'participants.csv', contents = 'first_name,last_name,email\n'): File {
  return new File([contents], name, { type: 'text/csv' });
}

function draft(overrides: Partial<ImportDraft> = {}): ImportDraft {
  return {
    type: 'PARTICIPANTS',
    eventId: '',
    duplicateStrategy: 'SKIP',
    file: csvFile(),
    ...overrides,
  };
}

describe('import selection validation', () => {
  it('builds upload fields for a global participants import', () => {
    const result = buildImportSelection(draft(), { isEventManager: false });

    expect(result.error).toBeNull();
    expect(result.fields).toEqual({
      type: 'PARTICIPANTS',
      duplicateStrategy: 'SKIP',
    });
    expect(result.file?.name).toBe('participants.csv');
  });

  it('requires an event for event-bound import types', () => {
    const result = buildImportSelection(draft({ type: 'REGISTRATIONS' }), {
      isEventManager: false,
    });

    expect(result.error).toBe('Un événement est obligatoire pour ce type d’import.');
    expect(result.file).toBeNull();
    expect(result.fields).toBeNull();
  });

  it('requires an event for an event manager even on participants imports', () => {
    const result = buildImportSelection(draft(), { isEventManager: true });

    expect(result.error).toBe('Sélectionnez l’événement auquel cet import est rattaché.');

    const scoped = buildImportSelection(draft({ eventId: EVENT_ID }), {
      isEventManager: true,
    });

    expect(scoped.error).toBeNull();
    expect(scoped.fields?.eventId).toBe(EVENT_ID);
  });

  it('rejects invalid event identifiers and non-CSV files', () => {
    expect(
      buildImportSelection(draft({ eventId: 'not-a-uuid' }), { isEventManager: false }),
    ).toEqual({
      file: null,
      fields: null,
      error: 'L’événement sélectionné n’est pas valide.',
    });

    expect(
      buildImportSelection(draft({ file: csvFile('data.xlsx') }), {
        isEventManager: false,
      }).error,
    ).toBe('Seuls les fichiers CSV sont acceptés. Les fichiers Excel ne sont pas pris en charge.');

    expect(
      buildImportSelection(draft({ file: new File([''], 'empty.csv') }), {
        isEventManager: false,
      }).error,
    ).toBe('Le fichier CSV sélectionné est vide.');
  });

  it('rejects a missing file or a wrong extension', () => {
    expect(buildImportSelection(draft({ file: null }), { isEventManager: false }).error).toBe(
      'Sélectionnez un fichier CSV à importer.',
    );

    expect(
      buildImportSelection(draft({ file: csvFile('participants.txt') }), {
        isEventManager: false,
      }).error,
    ).toBe('Le fichier doit avoir l’extension .csv.');
  });
});
