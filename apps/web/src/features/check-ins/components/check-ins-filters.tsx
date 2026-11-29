import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  CHECK_IN_REASON_LABELS,
  CHECK_IN_SOURCE_LABELS,
  CHECK_IN_STATUS_LABELS,
} from '@/lib/labels';
import type { CheckInReason, CheckInSource, CheckInStatus } from '@/types/domain';
import type { CheckInListFilters } from '../utils/check-ins-filters';
import { isCheckInFilterRangeInvalid } from '../utils/check-ins-filters';

export function CheckInsFilters({
  filters,
  onApply,
  onReset,
  disabled = false,
}: {
  filters: CheckInListFilters;
  onApply: (filters: CheckInListFilters) => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  function update<K extends keyof CheckInListFilters>(
    field: K,
    value: CheckInListFilters[K],
  ): void {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>): void {
    formEvent.preventDefault();
    onApply(draft);
  }

  const rangeInvalid = isCheckInFilterRangeInvalid(draft);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Filtres des check-ins"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-2">
          <label
            htmlFor="check-in-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Statut
          </label>
          <Select
            id="check-in-status"
            value={draft.status}
            onChange={(event) => update('status', event.target.value as CheckInStatus | '')}
          >
            <option value="">Tous les statuts</option>
            {Object.entries(CHECK_IN_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="check-in-reason"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Motif
          </label>
          <Select
            id="check-in-reason"
            value={draft.reason}
            onChange={(event) => update('reason', event.target.value as CheckInReason | '')}
          >
            <option value="">Tous les motifs</option>
            {Object.entries(CHECK_IN_REASON_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="check-in-source"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Source
          </label>
          <Select
            id="check-in-source"
            value={draft.source}
            onChange={(event) => update('source', event.target.value as CheckInSource | '')}
          >
            <option value="">Toutes les sources</option>
            {Object.entries(CHECK_IN_SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="check-in-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Check-in à partir du
          </label>
          <Input
            id="check-in-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="check-in-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Check-in avant le
          </label>
          <Input
            id="check-in-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>

        <div className="lg:col-span-1">
          <label
            htmlFor="check-in-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Tri
          </label>
          <Select
            id="check-in-sort"
            value={draft.sort}
            onChange={(event) => update('sort', event.target.value as CheckInListFilters['sort'])}
          >
            <option value="-checkedInAt">Récent</option>
            <option value="checkedInAt">Ancien</option>
            <option value="-createdAt">Créé récemment</option>
            <option value="createdAt">Créé anciennement</option>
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
            Les périodes portent sur l’heure du check-in. Les check-ins sont filtrés par rôle et,
            pour un responsable événement, sur son événement.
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
