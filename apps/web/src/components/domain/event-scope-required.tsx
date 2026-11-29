import { CalendarDays } from 'lucide-react';
import { EventSelect } from '@/components/domain/event-select';
import { EmptyState } from '@/components/feedback/states';

export function EventScopeRequired({
  description,
  onSelect,
}: {
  description: string;
  onSelect: (eventId: string) => void;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
      <EmptyState
        title="Sélectionnez un événement"
        description={description}
        icon={<CalendarDays aria-hidden="true" className="size-5" />}
        compact
      />
      <EventSelect
        id="required-event-select"
        label="Événement"
        value=""
        onChange={onSelect}
        className="mx-auto max-w-sm"
      />
    </div>
  );
}
