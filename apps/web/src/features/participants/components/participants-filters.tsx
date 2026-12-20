import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { ParticipantListFilters } from '../utils/participants-filters';
import { isParticipantFilterRangeInvalid } from '../utils/participants-filters';

export function ParticipantsFilters({
  filters,
  onApply,
  onReset,
  disabled = false,
}: {
  filters: ParticipantListFilters;
  onApply: (filters: ParticipantListFilters) => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  function update<K extends keyof ParticipantListFilters>(
    field: K,
    value: ParticipantListFilters[K],
  ): void {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>): void {
    formEvent.preventDefault();
    onApply(draft);
  }

  const rangeInvalid = isParticipantFilterRangeInvalid(draft);
  const searchTooShort = draft.q.trim().length === 1;
  const countryInvalid =
    draft.country.trim().length > 0 && !/^[A-Za-z]{2}$/.test(draft.country.trim());

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Filtres des participants"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <label
            htmlFor="participant-q"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Recherche
          </label>
          <Input
            id="participant-q"
            type="search"
            placeholder="Nom, prénom ou e-mail"
            value={draft.q}
            onChange={(event) => update('q', event.target.value)}
            aria-describedby={searchTooShort ? 'participant-q-hint' : undefined}
          />
          {searchTooShort ? (
            <p id="participant-q-hint" className="mt-1 text-xs text-warning">
              Saisissez au moins 2 caractères.
            </p>
          ) : null}
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="participant-country"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Pays
          </label>
          <Input
            id="participant-country"
            maxLength={2}
            placeholder="FR"
            value={draft.country}
            onChange={(event) => update('country', event.target.value.toUpperCase())}
            aria-invalid={countryInvalid}
          />
          {countryInvalid ? (
            <p className="mt-1 text-xs text-danger">Code ISO à 2 lettres.</p>
          ) : null}
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="participant-region"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Région
          </label>
          <Input
            id="participant-region"
            maxLength={100}
            value={draft.region}
            onChange={(event) => update('region', event.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="participant-city"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Ville
          </label>
          <Input
            id="participant-city"
            maxLength={100}
            value={draft.city}
            onChange={(event) => update('city', event.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="participant-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Créé à partir du
          </label>
          <Input
            id="participant-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="participant-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Créé avant le
          </label>
          <Input
            id="participant-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="participant-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Tri
          </label>
          <Select
            id="participant-sort"
            value={draft.sort}
            onChange={(event) =>
              update('sort', event.target.value as ParticipantListFilters['sort'])
            }
          >
            <option value="-createdAt">Création récente</option>
            <option value="createdAt">Création ancienne</option>
            <option value="lastName">Nom A–Z</option>
            <option value="-lastName">Nom Z–A</option>
            <option value="email">E-mail A–Z</option>
            <option value="-email">E-mail Z–A</option>
          </Select>
        </div>

        <div className="flex items-end justify-end gap-2 sm:col-span-2 lg:col-span-3">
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
            disabled={disabled || rangeInvalid || countryInvalid}
            icon={<Search className="size-4" />}
          >
            Appliquer
          </Button>
        </div>
      </div>

      {rangeInvalid ? (
        <p className="mt-2 text-xs text-danger" role="alert">
          La date de fin doit être postérieure à la date de début.
        </p>
      ) : null}
    </form>
  );
}
