import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { REGISTRATION_SOURCE_LABELS, REGISTRATION_STATUS_LABELS } from '@/lib/labels';
import type { RegistrationSource, RegistrationStatus } from '@/types/domain';
import type { RegistrationListFilters } from '../utils/registrations-filters';
import { isRegistrationFilterRangeInvalid } from '../utils/registrations-filters';

export function RegistrationsFilters({
  filters,
  onApply,
  onReset,
  disabled = false,
}: {
  filters: RegistrationListFilters;
  onApply: (filters: RegistrationListFilters) => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  function update<K extends keyof RegistrationListFilters>(
    field: K,
    value: RegistrationListFilters[K],
  ): void {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>): void {
    formEvent.preventDefault();
    onApply(draft);
  }

  const rangeInvalid = isRegistrationFilterRangeInvalid(draft);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Filtres des inscriptions"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <label
            htmlFor="registration-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Statut
          </label>
          <Select
            id="registration-status"
            value={draft.status}
            onChange={(event) => update('status', event.target.value as RegistrationStatus | '')}
          >
            <option value="">Tous les statuts</option>
            {Object.entries(REGISTRATION_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="registration-source"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Source
          </label>
          <Select
            id="registration-source"
            value={draft.source}
            onChange={(event) => update('source', event.target.value as RegistrationSource | '')}
          >
            <option value="">Toutes les sources</option>
            {Object.entries(REGISTRATION_SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="registration-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Inscrit à partir du
          </label>
          <Input
            id="registration-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="registration-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Inscrit avant le
          </label>
          <Input
            id="registration-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="registration-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Tri
          </label>
          <Select
            id="registration-sort"
            value={draft.sort}
            onChange={(event) =>
              update('sort', event.target.value as RegistrationListFilters['sort'])
            }
          >
            <option value="-registeredAt">Inscription récente</option>
            <option value="registeredAt">Inscription ancienne</option>
            <option value="-createdAt">Création récente</option>
            <option value="createdAt">Création ancienne</option>
          </Select>
        </div>
      </div>

      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        {rangeInvalid ? (
          <p className="text-xs text-danger" role="alert">
            La date de fin doit être postérieure à la date de début.
          </p>
        ) : (
          <span className="text-xs text-muted-foreground">
            Les inscriptions sont filtrées par rôle et, pour un responsable événement, sur son
            événement.
          </span>
        )}
        <div className="flex justify-end gap-2">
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
