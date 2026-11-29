import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { RefundListFilters } from '../utils/payments-filters';
import { isRefundFilterRangeInvalid } from '../utils/payments-filters';

export function RefundsFilters({
  filters,
  onApply,
  onReset,
  disabled = false,
}: {
  filters: RefundListFilters;
  onApply: (filters: RefundListFilters) => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  function update<K extends keyof RefundListFilters>(field: K, value: RefundListFilters[K]): void {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>): void {
    formEvent.preventDefault();
    onApply(draft);
  }

  const rangeInvalid = isRefundFilterRangeInvalid(draft);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Filtres des remboursements"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <label
            htmlFor="refund-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Remboursé à partir du
          </label>
          <Input
            id="refund-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="refund-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Remboursé avant le
          </label>
          <Input
            id="refund-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="refund-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Tri
          </label>
          <Select
            id="refund-sort"
            value={draft.sort}
            onChange={(event) => update('sort', event.target.value as RefundListFilters['sort'])}
          >
            <option value="-refundedAt">Remboursement récent</option>
            <option value="refundedAt">Remboursement ancien</option>
            <option value="-createdAt">Création récente</option>
            <option value="createdAt">Création ancienne</option>
            <option value="-amount">Montant décroissant</option>
            <option value="amount">Montant croissant</option>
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
            Les bornes de période portent sur la date effective du remboursement.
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
