import { useSearchParams } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';

export function useEventScope() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);
  const eventId = searchParams.get('eventId') ?? '';
  const requiresEventSelection = role === 'EVENT_MANAGER' && eventId.length === 0;

  function setEventId(nextEventId: string): void {
    const next = new URLSearchParams(searchParams);

    if (nextEventId.length === 0) {
      next.delete('eventId');
    } else {
      next.set('eventId', nextEventId);
    }

    setSearchParams(next, { replace: true });
  }

  return { eventId, requiresEventSelection, setEventId };
}
