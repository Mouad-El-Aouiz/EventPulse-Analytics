import { Filter, RotateCcw, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { AUDIT_CATEGORY_LABELS, AUDIT_RESULT_LABELS } from '@/lib/labels';
import type { AuditCategory, AuditResult } from '@/types/domain';
import { AUDIT_CATEGORY_VALUES, AUDIT_RESULT_VALUES } from '../audit-logs.types';
import {
  auditDateRangeError,
  hasAuditFilters,
  isValidAuditActorId,
  isValidAuditDate,
  type AuditLogFilters,
} from '../utils/audit-filters';
import { validateAuditTextFilters } from '../utils/admin-validation';

interface AuditLogFiltersFormProps {
  filters: AuditLogFilters;
  onApply: (filters: AuditLogFilters) => void;
  onReset: () => void;
}

function validateFilters(filters: AuditLogFilters): string | null {
  if (filters.from.length > 0 && !isValidAuditDate(filters.from)) {
    return 'La date de début est invalide.';
  }

  if (filters.to.length > 0 && !isValidAuditDate(filters.to)) {
    return 'La date de fin est invalide.';
  }

  const dateError = auditDateRangeError(filters);

  if (dateError !== null) {
    return dateError;
  }

  if (filters.actorUserId.length > 0 && !isValidAuditActorId(filters.actorUserId)) {
    return 'L’identifiant de l’acteur doit être un UUID valide.';
  }

  return validateAuditTextFilters(filters);
}

export function AuditLogFiltersForm({ filters, onApply, onReset }: AuditLogFiltersFormProps) {
  const [draft, setDraft] = useState<AuditLogFilters>(filters);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(filters);
    setError(null);
  }, [filters]);

  function update<K extends keyof AuditLogFilters>(field: K, value: AuditLogFilters[K]): void {
    setDraft((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const validationError = validateFilters(draft);

    if (validationError !== null) {
      setError(validationError);
      return;
    }

    setError(null);
    onApply(draft);
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Filter aria-hidden="true" className="size-4 text-muted-foreground" />
        Filtres du journal
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="audit-category"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Catégorie
          </label>
          <Select
            id="audit-category"
            value={draft.category}
            onChange={(event) => update('category', event.target.value as AuditCategory | '')}
          >
            <option value="">Toutes les catégories</option>
            {AUDIT_CATEGORY_VALUES.map((category) => (
              <option key={category} value={category}>
                {AUDIT_CATEGORY_LABELS[category]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="audit-result"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Résultat
          </label>
          <Select
            id="audit-result"
            value={draft.result}
            onChange={(event) => update('result', event.target.value as AuditResult | '')}
          >
            <option value="">Tous les résultats</option>
            {AUDIT_RESULT_VALUES.map((result) => (
              <option key={result} value={result}>
                {AUDIT_RESULT_LABELS[result]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="audit-action-type"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Type d’action
          </label>
          <Input
            id="audit-action-type"
            value={draft.actionType}
            maxLength={80}
            placeholder="ex. INVITATION_CREATED"
            onChange={(event) => update('actionType', event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="audit-resource-type"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Type de ressource
          </label>
          <Input
            id="audit-resource-type"
            value={draft.resourceType}
            maxLength={50}
            placeholder="ex. membership"
            onChange={(event) => update('resourceType', event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="audit-resource-id"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Identifiant de ressource
          </label>
          <Input
            id="audit-resource-id"
            value={draft.resourceId}
            maxLength={200}
            onChange={(event) => update('resourceId', event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="audit-actor-id"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Acteur (UUID)
          </label>
          <Input
            id="audit-actor-id"
            value={draft.actorUserId}
            maxLength={36}
            placeholder="UUID utilisateur"
            onChange={(event) => update('actorUserId', event.target.value.trim())}
          />
        </div>

        <div>
          <label
            htmlFor="audit-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Du (UTC)
          </label>
          <Input
            id="audit-from"
            type="date"
            value={draft.from}
            onChange={(event) => update('from', event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="audit-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Au (UTC, inclus)
          </label>
          <Input
            id="audit-to"
            type="date"
            value={draft.to}
            onChange={(event) => update('to', event.target.value)}
          />
        </div>
      </div>

      {error === null ? null : (
        <p
          className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" icon={<Search className="size-3.5" />}>
          Appliquer les filtres
        </Button>
        {hasAuditFilters(filters) ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<RotateCcw className="size-3.5" />}
            onClick={onReset}
          >
            Réinitialiser
          </Button>
        ) : null}
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Les bornes de date sont interprétées en UTC. La date de fin inclut toute la journée
        sélectionnée.
      </p>
    </form>
  );
}
