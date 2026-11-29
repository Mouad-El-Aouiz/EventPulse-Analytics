import type { DuplicateStrategy, ImportType } from '@/types/domain';
import type { ImportUploadFields } from '../imports.types';
import { requiresEvent } from '../imports.types';
import { isValidImportUuid } from './imports-filters';

export interface ImportDraft {
  type: ImportType;
  eventId: string;
  duplicateStrategy: DuplicateStrategy;
  file: File | null;
}

export type ImportSelectionResult =
  | { file: File; fields: ImportUploadFields; error: null }
  | { file: null; fields: null; error: string };

export function isCsvFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.csv');
}

export function validateCsvFile(file: File | null): string | null {
  if (file === null) {
    return 'Sélectionnez un fichier CSV à importer.';
  }

  if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
    return 'Seuls les fichiers CSV sont acceptés. Les fichiers Excel ne sont pas pris en charge.';
  }

  if (!isCsvFile(file)) {
    return 'Le fichier doit avoir l’extension .csv.';
  }

  if (file.size === 0) {
    return 'Le fichier CSV sélectionné est vide.';
  }

  return null;
}

export function buildImportSelection(
  draft: ImportDraft,
  options: { isEventManager: boolean },
): ImportSelectionResult {
  const fileError = validateCsvFile(draft.file);

  if (fileError !== null || draft.file === null) {
    return { file: null, fields: null, error: fileError ?? 'Sélectionnez un fichier CSV.' };
  }

  const eventId = draft.eventId.trim();

  if (eventId === '' && (requiresEvent(draft.type) || options.isEventManager)) {
    return {
      file: null,
      fields: null,
      error: options.isEventManager
        ? 'Sélectionnez l’événement auquel cet import est rattaché.'
        : 'Un événement est obligatoire pour ce type d’import.',
    };
  }

  if (eventId !== '' && !isValidImportUuid(eventId)) {
    return {
      file: null,
      fields: null,
      error: 'L’événement sélectionné n’est pas valide.',
    };
  }

  return {
    file: draft.file,
    fields: {
      type: draft.type,
      duplicateStrategy: draft.duplicateStrategy,
      ...(eventId === '' ? {} : { eventId }),
    },
    error: null,
  };
}
