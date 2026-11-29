import { Filter } from 'lucide-react';
import { Select } from '@/components/ui/select';
import { formatDate } from '@/lib/format/dates';
import { EVENT_STATUS_LABELS, IMPORT_STATUS_LABELS, IMPORT_TYPE_LABELS } from '@/lib/labels';
import type { EventStatus, ImportStatus, ImportType } from '@/types/domain';
import type { ImportListFilters } from '../utils/imports-filters';
import { IMPORT_STATUSES, IMPORT_TYPES } from '../utils/import-values';

export interface ImportFilterEventOption {
  id: string;
  name: string;
  startAt: string;
  status: EventStatus;
}

export function ImportListFiltersForm({
  filters,
  events,
  eventsLoading,
  requireEvent,
  onChange,
  onReset,
}: {
  filters: ImportListFilters;
  events: ImportFilterEventOption[];
  eventsLoading: boolean;
  requireEvent: boolean;
  onChange: (filters: ImportListFilters) => void;
  onReset: () => void;
}) {
  const hasFilters = filters.type !== '' || filters.status !== '' || filters.eventId !== '';

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground sm:mr-2">
          <Filter aria-hidden="true" className="size-4 text-muted-foreground" />
          Filtres
        </div>

        <div>
          <label
            htmlFor="imports-type"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Type
          </label>
          <Select
            id="imports-type"
            value={filters.type}
            onChange={(event) =>
              onChange({ ...filters, type: event.target.value as ImportType | '' })
            }
          >
            <option value="">Tous les types</option>
            {IMPORT_TYPES.map((type) => (
              <option key={type} value={type}>
                {IMPORT_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="imports-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Statut
          </label>
          <Select
            id="imports-status"
            value={filters.status}
            onChange={(event) =>
              onChange({ ...filters, status: event.target.value as ImportStatus | '' })
            }
          >
            <option value="">Tous les statuts</option>
            {IMPORT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {IMPORT_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="imports-event"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Événement {requireEvent ? '(obligatoire)' : ''}
          </label>
          <Select
            id="imports-event"
            value={filters.eventId}
            disabled={eventsLoading}
            onChange={(event) => onChange({ ...filters, eventId: event.target.value })}
          >
            <option value="">
              {requireEvent ? 'Sélectionnez un événement' : 'Tous les événements'}
            </option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name} — {formatDate(event.startAt)} ({EVENT_STATUS_LABELS[event.status]})
              </option>
            ))}
          </Select>
        </div>

        {hasFilters ? (
          <button
            type="button"
            className="h-10 text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
            onClick={onReset}
          >
            Réinitialiser
          </button>
        ) : null}
      </div>

      {requireEvent && filters.eventId === '' ? (
        <p className="text-xs leading-5 text-warning" role="status">
          En tant que responsable événement, sélectionnez un événement pour consulter son historique
          d’imports.
        </p>
      ) : null}
    </div>
  );
}
