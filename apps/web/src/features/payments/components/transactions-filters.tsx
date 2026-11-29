import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { TRANSACTION_STATUS_LABELS, TRANSACTION_TYPE_LABELS } from '@/lib/labels';
import type { TransactionStatus, TransactionType } from '@/types/domain';
import type { TransactionListFilters } from '../utils/payments-filters';
import { isTransactionFilterRangeInvalid } from '../utils/payments-filters';

export function TransactionsFilters({
  filters,
  onApply,
  onReset,
  disabled = false,
}: {
  filters: TransactionListFilters;
  onApply: (filters: TransactionListFilters) => void;
  onReset: () => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  function update<K extends keyof TransactionListFilters>(
    field: K,
    value: TransactionListFilters[K],
  ): void {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>): void {
    formEvent.preventDefault();
    onApply(draft);
  }

  const rangeInvalid = isTransactionFilterRangeInvalid(draft);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Filtres des transactions"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <label
            htmlFor="transaction-type"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Type
          </label>
          <Select
            id="transaction-type"
            value={draft.type}
            onChange={(event) => update('type', event.target.value as TransactionType | '')}
          >
            <option value="">Tous les types</option>
            {Object.entries(TRANSACTION_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="transaction-status"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Statut
          </label>
          <Select
            id="transaction-status"
            value={draft.status}
            onChange={(event) => update('status', event.target.value as TransactionStatus | '')}
          >
            <option value="">Tous les statuts</option>
            {Object.entries(TRANSACTION_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="transaction-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Payée à partir du
          </label>
          <Input
            id="transaction-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="transaction-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Payée avant le
          </label>
          <Input
            id="transaction-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="transaction-sort"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Tri
          </label>
          <Select
            id="transaction-sort"
            value={draft.sort}
            onChange={(event) =>
              update('sort', event.target.value as TransactionListFilters['sort'])
            }
          >
            <option value="-createdAt">Création récente</option>
            <option value="createdAt">Création ancienne</option>
            <option value="-paidAt">Paiement récent</option>
            <option value="paidAt">Paiement ancien</option>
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
            Les bornes de période portent sur la date de paiement effectif.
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
