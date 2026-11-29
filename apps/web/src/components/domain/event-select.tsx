import { formatDate } from '@/lib/format/dates';
import { EVENT_STATUS_LABELS } from '@/lib/labels';
import { useSessionStore } from '@/stores/session.store';
import { useEventOptionsQuery } from '@/features/events/hooks/use-events';
import { Select } from '@/components/ui/select';

interface EventSelectProps {
  id: string;
  value: string;
  onChange: (eventId: string) => void;
  allowAll?: boolean;
  allLabel?: string;
  label?: string;
  disabled?: boolean;
  enabled?: boolean;
  className?: string;
}

export function EventSelect({
  id,
  value,
  onChange,
  allowAll = false,
  allLabel = 'Tous les événements',
  label,
  disabled = false,
  enabled = true,
  className,
}: EventSelectProps) {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const eventsQuery = useEventOptionsQuery(organizationId, enabled);
  const events = eventsQuery.data ?? [];
  const isDisabled = disabled || eventsQuery.isPending;

  return (
    <div className={className}>
      {label === undefined ? null : (
        <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted-foreground">
          {label}
        </label>
      )}
      <Select
        id={id}
        value={value}
        disabled={isDisabled}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-52"
      >
        {allowAll ? (
          <option value="">{allLabel}</option>
        ) : (
          <option value="">Sélectionner un événement</option>
        )}
        {events.map((event) => (
          <option key={event.id} value={event.id}>
            {event.name} — {formatDate(event.startAt)} ({EVENT_STATUS_LABELS[event.status]})
          </option>
        ))}
      </Select>
      {value.length > 0 && eventsQuery.isSuccess && !events.some((event) => event.id === value) ? (
        <p className="mt-1 text-xs text-warning">
          L’événement sélectionné n’est plus disponible dans votre périmètre.
        </p>
      ) : null}
    </div>
  );
}
