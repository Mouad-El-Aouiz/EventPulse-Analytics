import { Filter } from 'lucide-react';
import { EventSelect } from '@/components/domain/event-select';
import { Select } from '@/components/ui/select';
import { EVENT_TYPE_LABELS } from '@/features/overview/utils/overview-format';
import type { EventType } from '@/features/overview/overview.types';
import {
  ANALYTICS_EVENT_TYPES,
  ANALYTICS_GEO_LEVEL_LABELS,
  ANALYTICS_GEO_LEVELS,
  ANALYTICS_MODE_LABELS,
  ANALYTICS_MODES,
  type AnalyticsGeoLevel,
  type AnalyticsMode,
  type AnalyticsScope,
} from '../analytics.types';

export function AnalyticsScopeFilters({
  scope,
  onChange,
  showGeoLevel = false,
}: {
  scope: AnalyticsScope;
  onChange: (scope: Partial<AnalyticsScope>) => void;
  showGeoLevel?: boolean;
}) {
  return (
    <section
      aria-label="Périmètre analytique"
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Filter aria-hidden="true" className="size-4 text-muted-foreground" />
        Périmètre
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <EventSelect
          id="analytics-scope-event"
          label="Événement"
          value={scope.eventId}
          allowAll
          allLabel="Tous les événements"
          onChange={(eventId) => onChange({ eventId })}
        />

        <div>
          <label
            htmlFor="analytics-scope-type"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Type d’événement
          </label>
          <Select
            id="analytics-scope-type"
            value={scope.eventType}
            onChange={(event) => onChange({ eventType: event.target.value as EventType | '' })}
          >
            <option value="">Tous les types</option>
            {ANALYTICS_EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {EVENT_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="analytics-scope-mode"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Mode
          </label>
          <Select
            id="analytics-scope-mode"
            value={scope.mode}
            onChange={(event) => onChange({ mode: event.target.value as AnalyticsMode | '' })}
          >
            <option value="">Automatique</option>
            {ANALYTICS_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {ANALYTICS_MODE_LABELS[mode]}
              </option>
            ))}
          </Select>
        </div>

        {showGeoLevel ? (
          <div>
            <label
              htmlFor="analytics-scope-geo"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Niveau géographique
            </label>
            <Select
              id="analytics-scope-geo"
              value={scope.geoLevel}
              onChange={(event) => onChange({ geoLevel: event.target.value as AnalyticsGeoLevel })}
            >
              {ANALYTICS_GEO_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {ANALYTICS_GEO_LEVEL_LABELS[level]}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Le périmètre est résolu et contrôlé par le backend selon votre rôle et vos événements
        affectés.
      </p>
    </section>
  );
}
