import { FileUp, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatDate, formatFileSize } from '@/lib/format/dates';
import { DUPLICATE_STRATEGY_LABELS, EVENT_STATUS_LABELS, IMPORT_TYPE_LABELS } from '@/lib/labels';
import type { DuplicateStrategy, EventStatus, ImportType } from '@/types/domain';
import type { ImportPreviewResult } from '../imports.types';
import { requiresEvent } from '../imports.types';
import type { ImportPreviewInput } from '../hooks/use-imports';
import { ImportPreviewPanel } from './import-preview-panel';
import {
  DUPLICATE_STRATEGIES,
  DUPLICATE_STRATEGY_DESCRIPTIONS,
  IMPORT_COLUMNS,
  IMPORT_TYPES,
} from '../utils/import-values';
import { buildImportSelection, type ImportDraft } from '../utils/imports-validation';

export interface ImportEventOption {
  id: string;
  name: string;
  startAt: string;
  status: EventStatus;
}

interface ImportUploadFormProps {
  events: ImportEventOption[];
  eventsLoading: boolean;
  eventsError: string | null;
  isEventManager: boolean;
  preview: ImportPreviewResult | null;
  previewError: string | null;
  isPreviewing: boolean;
  submitError: string | null;
  isSubmitting: boolean;
  onPreview: (input: ImportPreviewInput) => void;
  onConfirm: (input: ImportPreviewInput) => void;
  onResetPreview: () => void;
}

export function ImportUploadForm({
  events,
  eventsLoading,
  eventsError,
  isEventManager,
  preview,
  previewError,
  isPreviewing,
  submitError,
  isSubmitting,
  onPreview,
  onConfirm,
  onResetPreview,
}: ImportUploadFormProps) {
  const [type, setType] = useState<ImportType>('PARTICIPANTS');
  const [eventId, setEventId] = useState('');
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('SKIP');
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const eventRequired = requiresEvent(type) || isEventManager;
  const columns = IMPORT_COLUMNS[type];
  const busy = isPreviewing || isSubmitting;

  function resetFeedback(): void {
    setFormError(null);
    onResetPreview();
  }

  function handleTypeChange(next: ImportType): void {
    setType(next);
    resetFeedback();
  }

  function handleEventChange(next: string): void {
    setEventId(next);
    resetFeedback();
  }

  function handleStrategyChange(next: DuplicateStrategy): void {
    setDuplicateStrategy(next);
    resetFeedback();
  }

  function handleFileChange(next: File | null): void {
    setFile(next);
    resetFeedback();
  }

  function currentDraft(): ImportDraft {
    return { type, eventId, duplicateStrategy, file };
  }

  function handlePreview(): void {
    const selection = buildImportSelection(currentDraft(), { isEventManager });

    if (selection.error !== null) {
      setFormError(selection.error);
      return;
    }

    setFormError(null);
    onPreview({ file: selection.file, fields: selection.fields });
  }

  function handleConfirm(): void {
    const selection = buildImportSelection(currentDraft(), { isEventManager });

    if (selection.error !== null) {
      setFormError(selection.error);
      return;
    }

    setFormError(null);
    onConfirm({ file: selection.file, fields: selection.fields });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    handlePreview();
  }

  const visibleError = formError ?? previewError ?? submitError;

  return (
    <section
      aria-labelledby="import-upload-title"
      className="rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
          <FileUp aria-hidden="true" className="size-4" />
        </span>
        <div>
          <h2 id="import-upload-title" className="text-base font-semibold text-foreground">
            Nouvel import CSV
          </h2>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            Envoyez un fichier CSV UTF-8. La prévisualisation et l’import sont analysés côté
            serveur, puis le traitement s’exécute en arrière-plan.
          </p>
        </div>
      </div>

      <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="import-type"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Type d’import
            </label>
            <Select
              id="import-type"
              value={type}
              disabled={busy}
              onChange={(event) => handleTypeChange(event.target.value as ImportType)}
            >
              {IMPORT_TYPES.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {IMPORT_TYPE_LABELS[candidate]}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="import-event"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Événement {eventRequired ? '(obligatoire)' : '(optionnel)'}
            </label>
            <Select
              id="import-event"
              value={eventId}
              disabled={busy || eventsLoading}
              onChange={(event) => handleEventChange(event.target.value)}
            >
              <option value="">
                {eventRequired
                  ? 'Sélectionnez un événement'
                  : 'Aucun événement (import global participants)'}
              </option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name} — {formatDate(event.startAt)} ({EVENT_STATUS_LABELS[event.status]})
                </option>
              ))}
            </Select>
            {eventsLoading ? (
              <p className="mt-1 text-xs text-muted-foreground" role="status">
                Chargement des événements…
              </p>
            ) : eventsError !== null ? (
              <p className="mt-1 text-xs text-danger" role="alert">
                {eventsError}
              </p>
            ) : events.length === 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Aucun événement disponible dans votre périmètre.
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="import-duplicate-strategy"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Stratégie de doublons
            </label>
            <Select
              id="import-duplicate-strategy"
              value={duplicateStrategy}
              disabled={busy}
              onChange={(event) => handleStrategyChange(event.target.value as DuplicateStrategy)}
            >
              {DUPLICATE_STRATEGIES.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {DUPLICATE_STRATEGY_LABELS[candidate]}
                </option>
              ))}
            </Select>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {DUPLICATE_STRATEGY_DESCRIPTIONS[duplicateStrategy]}
            </p>
          </div>

          <div>
            <label
              htmlFor="import-file"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Fichier CSV
            </label>
            <input
              id="import-file"
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              className="block w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground"
              onChange={(event) => handleFileChange(event.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {file === null
                ? 'Format CSV uniquement. Les fichiers Excel ne sont pas pris en charge.'
                : `${file.name} · ${formatFileSize(file.size)}`}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background p-4">
          <h3 className="text-sm font-medium text-foreground">Colonnes attendues</h3>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Obligatoires :{' '}
            <span className="font-mono text-foreground">{columns.required.join(', ')}</span>
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Optionnelles :{' '}
            <span className="font-mono text-foreground">{columns.optional.join(', ')}</span>
          </p>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Le séparateur virgule ou point-virgule est détecté par le serveur. Les valeurs de date
            doivent être au format ISO 8601 avec fuseau horaire.
          </p>
        </div>

        {visibleError === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {visibleError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs leading-5 text-muted-foreground">
            {eventRequired
              ? 'Cet import sera rattaché à l’événement sélectionné.'
              : 'Sans événement, le périmètre global de l’organisation s’applique.'}
          </p>
          <Button
            type="submit"
            variant="secondary"
            loading={isPreviewing}
            disabled={isSubmitting}
            icon={<Search className="size-4" />}
          >
            {preview === null ? 'Analyser le fichier' : 'Relancer l’analyse'}
          </Button>
        </div>
      </form>

      {preview === null ? null : (
        <div className="mt-5">
          <ImportPreviewPanel
            preview={preview}
            isSubmitting={isSubmitting}
            onConfirm={handleConfirm}
          />
        </div>
      )}
    </section>
  );
}
