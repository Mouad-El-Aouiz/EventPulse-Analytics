import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EVENT_STATUS_LABELS, EVENT_TYPE_LABELS } from '@/lib/labels';
import type { EventStatus, EventType } from '@/types/domain';
import type { EventListFilters } from '../utils/events-filters';
import { isEventFilterRangeInvalid } from '../utils/events-filters';

interface EventsFiltersProps {
  filters: EventListFilters;
  onApply: (filters: EventListFilters) => void;
  onReset: () => void;
  disabled?: boolean;
}

export function EventsFilters({ filters, onApply, onReset, disabled = false }: EventsFiltersProps) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  function update<K extends keyof EventListFilters>(field: K, value: EventListFilters[K]): void {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onApply(draft);
  }

  const rangeInvalid = isEventFilterRangeInvalid(draft);
  const searchTooShort = draft.q.trim().length === 1;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Filtres des événements"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2">
          <label htmlFor="event-q" className="mb-1 block text-xs font-medium text-muted-foreground">
            Recherche par nom
          </label>
          <Input
            id="event-q"
            type="search"
            placeholder="Nom de l’événement"
            value={draft.q}
            onChange={(event) => update('q', event.target.value)}
            aria-describedby={searchTooShort ? 'event-q-hint' : undefined}
          />
          {searchTooShort ? (
            <p id="event-q-hint" className="mt-1 text-xs text-warning">
              Saisissez au moins 2 caractères.
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="event-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Statut
          </label>
          <Select
            id="event-status"
            value={draft.status}
            onChange={(event) => update('status', event.target.value as EventStatus | '')}
          >
            <option value="">Tous les statuts</option>
            {Object.entries(EVENT_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="event-type"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Type
          </label>
          <Select
            id="event-type"
            value={draft.eventType}
            onChange={(event) => update('eventType', event.target.value as EventType | '')}
          >
            <option value="">Tous les types</option>
            {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="event-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Début à partir du
          </label>
          <Input
            id="event-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="event-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Début avant le
          </label>
          <Input
            id="event-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="event-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Tri
          </label>
          <Select
            id="event-sort"
            value={draft.sort}
            onChange={(event) => update('sort', event.target.value as EventListFilters['sort'])}
          >
            <option value="-startAt">Début décroissant</option>
            <option value="startAt">Début croissant</option>
            <option value="-createdAt">Création récente</option>
            <option value="createdAt">Création ancienne</option>
            <option value="name">Nom A–Z</option>
            <option value="-name">Nom Z–A</option>
          </Select>
        </div>

        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-5">
          {rangeInvalid ? (
            <p className="text-xs text-danger" role="alert">
              La date de fin doit être postérieure à la date de début.
            </p>
          ) : null}
        </div>

        <div className="flex items-end justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            disabled={disabled}
            icon={<RotateCcw className="size-4" />}
          >
            Réinitialiser
          </Button>
          <Button
            type="submit"
            disabled={disabled || rangeInvalid}
            icon={<Search className="size-4" />}
          >
            Appliquer
          </Button>
        </div>
      </div>
    </form>
  );
}
