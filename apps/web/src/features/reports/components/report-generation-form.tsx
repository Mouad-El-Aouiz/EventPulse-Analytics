import { CalendarClock, FileDown, Filter } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatDate } from '@/lib/format/dates';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  EXPORT_FORMAT_LABELS,
  REPORT_TYPE_LABELS,
} from '@/lib/labels';
import type { EventStatus, EventType, ExportFormat, ReportType } from '@/types/domain';
import type { CreateExportPayload, ReportCatalogEntry, ReportMode } from '../reports.types';
import { REPORT_MODE_LABELS, REPORT_MODES } from '../reports.types';
import { EVENT_STATUSES_REPORT, EVENT_TYPES_REPORT } from '../utils/report-values';
import { MAX_EVENT_FILTERS, buildExportPayload } from '../utils/reports-validation';

export interface ReportEventOption {
  id: string;
  name: string;
  startAt: string;
  status: EventStatus;
}

interface ReportGenerationFormProps {
  catalog: ReportCatalogEntry[];
  events: ReportEventOption[];
  eventsLoading: boolean;
  eventsError: string | null;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (payload: CreateExportPayload) => void;
}

export function ReportGenerationForm({
  catalog,
  events,
  eventsLoading,
  eventsError,
  isSubmitting,
  submitError,
  onSubmit,
}: ReportGenerationFormProps) {
  const [reportType, setReportType] = useState<ReportType>(catalog[0]?.code ?? 'FINANCIAL');
  const [format, setFormat] = useState<ExportFormat>('CSV');
  const [eventIds, setEventIds] = useState<string[]>([]);
  const [eventType, setEventType] = useState<EventType | ''>('');
  const [eventStatuses, setEventStatuses] = useState<EventStatus[]>([]);
  const [mode, setMode] = useState<ReportMode | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const entry = catalog.find((candidate) => candidate.code === reportType);
  const formats = entry?.formats ?? [];
  const availableFormats = formats.length > 0 ? formats : (['CSV'] as ExportFormat[]);

  function handleReportTypeChange(next: ReportType): void {
    const nextEntry = catalog.find((candidate) => candidate.code === next);

    setReportType(next);

    if (nextEntry !== undefined && !nextEntry.formats.includes(format)) {
      setFormat(nextEntry.formats[0] ?? 'CSV');
    }

    setFormError(null);
  }

  function toggleEvent(eventId: string): void {
    setEventIds((current) =>
      current.includes(eventId)
        ? current.filter((candidate) => candidate !== eventId)
        : current.length >= MAX_EVENT_FILTERS
          ? current
          : [...current, eventId],
    );
    setFormError(null);
  }

  function toggleStatus(status: EventStatus): void {
    setEventStatuses((current) =>
      current.includes(status)
        ? current.filter((candidate) => candidate !== status)
        : [...current, status],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = buildExportPayload({
      reportType,
      format,
      eventIds,
      eventType,
      eventStatuses,
      mode,
      from,
      to,
    });

    if (result.payload === null) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    onSubmit(result.payload);
  }

  const visibleError = formError ?? submitError;

  return (
    <section
      id="report-generation"
      aria-labelledby="report-generation-title"
      className="scroll-mt-6 rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
          <FileDown aria-hidden="true" className="size-4" />
        </span>
        <div>
          <h2 id="report-generation-title" className="text-base font-semibold text-foreground">
            Générer un export
          </h2>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            La génération est asynchrone : l’export apparaît dans l’historique puis peut être
            téléchargé via un lien signé temporaire.
          </p>
        </div>
      </div>

      <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="report-type"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Type de rapport
            </label>
            <Select
              id="report-type"
              value={reportType}
              disabled={isSubmitting}
              onChange={(event) => handleReportTypeChange(event.target.value as ReportType)}
            >
              {catalog.map((candidate) => (
                <option key={candidate.code} value={candidate.code}>
                  {candidate.name}
                </option>
              ))}
            </Select>
            {entry === undefined ? null : (
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{entry.description}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="report-format"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Format
            </label>
            <Select
              id="report-format"
              value={format}
              disabled={isSubmitting}
              onChange={(event) => setFormat(event.target.value as ExportFormat)}
            >
              {availableFormats.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {EXPORT_FORMAT_LABELS[candidate]}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <fieldset className="rounded-lg border border-border bg-background p-4">
          <legend className="px-1 text-sm font-medium text-foreground">
            Événements {reportType === 'EVENT_COMPARISON' ? '(au moins deux)' : '(optionnel)'}
          </legend>
          {eventsLoading ? (
            <p className="text-sm text-muted-foreground" role="status">
              Chargement des événements…
            </p>
          ) : eventsError !== null ? (
            <p className="text-sm text-danger" role="alert">
              {eventsError}
            </p>
          ) : events.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun événement disponible dans votre périmètre.
            </p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {events.map((event) => (
                <label key={event.id} className="flex items-start gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 rounded border-border-strong accent-primary"
                    checked={eventIds.includes(event.id)}
                    disabled={
                      isSubmitting ||
                      (!eventIds.includes(event.id) && eventIds.length >= MAX_EVENT_FILTERS)
                    }
                    onChange={() => toggleEvent(event.id)}
                  />
                  <span>
                    {event.name}
                    <span className="ml-2 text-xs text-muted-foreground">
                      {formatDate(event.startAt)} · {EVENT_STATUS_LABELS[event.status]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {eventIds.length} sélectionné{eventIds.length > 1 ? 's' : ''} sur un maximum de{' '}
            {MAX_EVENT_FILTERS}. Sans sélection, le backend applique son périmètre par défaut.
          </p>
          {reportType === 'EVENT_COMPARISON' ? (
            <p className="mt-1 text-xs text-warning">
              La comparaison inter-événements exige au moins deux événements explicitement
              sélectionnés.
            </p>
          ) : null}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="report-event-type"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Type d’événement
            </label>
            <Select
              id="report-event-type"
              value={eventType}
              disabled={isSubmitting}
              onChange={(event) => setEventType(event.target.value as EventType | '')}
            >
              <option value="">Tous les types</option>
              {EVENT_TYPES_REPORT.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {EVENT_TYPE_LABELS[candidate]}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label
              htmlFor="report-mode"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Mode analytique
            </label>
            <Select
              id="report-mode"
              value={mode}
              disabled={isSubmitting}
              onChange={(event) => setMode(event.target.value as ReportMode | '')}
            >
              <option value="">Automatique</option>
              {REPORT_MODES.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {REPORT_MODE_LABELS[candidate]}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <fieldset>
          <legend className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Filter aria-hidden="true" className="size-4 text-muted-foreground" />
            Statuts d’événement (optionnel)
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {EVENT_STATUSES_REPORT.map((status) => (
              <label key={status} className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="size-4 rounded border-border-strong accent-primary"
                  checked={eventStatuses.includes(status)}
                  disabled={isSubmitting}
                  onChange={() => toggleStatus(status)}
                />
                {EVENT_STATUS_LABELS[status]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="rounded-lg border border-border bg-background p-4">
          <legend className="flex items-center gap-2 px-1 text-sm font-medium text-foreground">
            <CalendarClock aria-hidden="true" className="size-4 text-muted-foreground" />
            Période (optionnelle)
          </legend>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Du
              <input
                type="date"
                value={from}
                disabled={isSubmitting}
                className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                onChange={(event) => {
                  setFrom(event.target.value);
                  setFormError(null);
                }}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Au
              <input
                type="date"
                value={to}
                disabled={isSubmitting}
                className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                onChange={(event) => {
                  setTo(event.target.value);
                  setFormError(null);
                }}
              />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Laissez les deux dates vides pour utiliser le périmètre temporel par défaut du backend.
          </p>
        </fieldset>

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
            {REPORT_TYPE_LABELS[reportType]} · {EXPORT_FORMAT_LABELS[format]} · Les données
            sensibles sont pseudonymisées par le backend selon votre rôle.
          </p>
          <Button type="submit" loading={isSubmitting} icon={<FileDown className="size-4" />}>
            Lancer l’export
          </Button>
        </div>
      </form>
    </section>
  );
}
