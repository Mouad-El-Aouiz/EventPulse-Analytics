import { CalendarDays, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { cn } from '@/lib/utils';
import {
  PERIOD_OPTIONS,
  validateCustomRange,
  type OverviewPeriodSelection,
  type PresetDays,
} from '../utils/overview-filters';

interface OverviewFiltersProps {
  selection: OverviewPeriodSelection;
  comparePrevious: boolean;
  warning: string | null;
  isUpdating: boolean;
  onSelectPreset: (days: PresetDays) => void;
  onApplyCustom: (from: string, to: string) => void;
  onCompareChange: (checked: boolean) => void;
}

export function OverviewFilters({
  selection,
  comparePrevious,
  warning,
  isUpdating,
  onSelectPreset,
  onApplyCustom,
  onCompareChange,
}: OverviewFiltersProps) {
  const [showCustom, setShowCustom] = useState(selection.kind === 'custom');
  const [customFrom, setCustomFrom] = useState(selection.kind === 'custom' ? selection.from : '');
  const [customTo, setCustomTo] = useState(selection.kind === 'custom' ? selection.to : '');
  const [customError, setCustomError] = useState<string | null>(null);

  function handleCustomSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = validateCustomRange(customFrom, customTo);

    if (result.selection === null) {
      setCustomError(result.error);
      return;
    }

    setCustomError(null);
    onApplyCustom(result.selection.from, result.selection.to);
  }

  return (
    <section
      aria-label="Filtres du tableau de bord"
      className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-2 text-sm font-medium text-foreground">
              <CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />
              Période
            </span>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Périodes rapides">
              {PERIOD_OPTIONS.map((option) => {
                const active = selection.kind === 'preset' && selection.days === option.days;

                return (
                  <button
                    key={option.days}
                    type="button"
                    aria-pressed={active}
                    className={cn(
                      'h-10 rounded-md border px-3 text-sm font-medium transition-colors',
                      active
                        ? 'border-brand-600 bg-brand-100 text-brand-700'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                    onClick={() => {
                      onSelectPreset(option.days);
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
              <button
                type="button"
                aria-expanded={showCustom}
                className={cn(
                  'h-10 rounded-md border px-3 text-sm font-medium transition-colors',
                  selection.kind === 'custom'
                    ? 'border-brand-600 bg-brand-100 text-brand-700'
                    : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
                onClick={() => {
                  setShowCustom((current) => !current);
                }}
              >
                Personnalisée
              </button>
            </div>
          </div>

          {showCustom ? (
            <form
              className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3 sm:flex-row sm:items-end"
              onSubmit={handleCustomSubmit}
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Du
                <input
                  type="date"
                  required
                  value={customFrom}
                  className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                  onChange={(event) => {
                    setCustomFrom(event.target.value);
                    setCustomError(null);
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Au
                <input
                  type="date"
                  required
                  value={customTo}
                  className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                  onChange={(event) => {
                    setCustomTo(event.target.value);
                    setCustomError(null);
                  }}
                />
              </label>
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-brand-700"
              >
                Appliquer
              </button>
            </form>
          ) : null}

          {customError === null ? null : (
            <p className="text-sm text-danger" role="alert">
              {customError}
            </p>
          )}

          {warning === null ? null : (
            <p className="text-sm text-warning" role="status">
              {warning}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <label className="flex min-h-10 items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={comparePrevious}
              className="size-4 rounded border-border-strong accent-primary"
              onChange={(event) => {
                onCompareChange(event.target.checked);
              }}
            />
            Comparer à la période précédente
          </label>

          <p
            className="flex min-h-6 items-center gap-2 text-xs text-muted-foreground"
            aria-live="polite"
          >
            {isUpdating ? (
              <>
                <Loader2
                  aria-hidden="true"
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                />
                Mise à jour des indicateurs…
              </>
            ) : (
              'Les filtres sont synchronisés avec l’URL.'
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
