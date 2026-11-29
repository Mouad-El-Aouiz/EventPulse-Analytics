import { CalendarDays, MapPin, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { EventStatusBadge } from '@/components/domain/status-badges';
import { formatDateTime } from '@/lib/format/dates';
import { EVENT_TYPE_LABELS } from '@/lib/labels';
import type { EventView } from '../events.types';

export function EventListTable({ events }: { events: EventView[] }) {
  return (
    <TableShell>
      <Table>
        <THead>
          <tr>
            <Th>Événement</Th>
            <Th>Type</Th>
            <Th>Statut</Th>
            <Th>Déroulement</Th>
            <Th>Lieu</Th>
            <Th>Responsable</Th>
          </tr>
        </THead>
        <TBody>
          {events.map((event) => (
            <Tr key={event.id}>
              <Td>
                <Link
                  to={`/events/${event.id}`}
                  className="font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  {event.name}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">Fuseau : {event.timezone}</p>
              </Td>
              <Td>
                <Badge tone="muted" withDot={false}>
                  {EVENT_TYPE_LABELS[event.type]}
                </Badge>
              </Td>
              <Td>
                <EventStatusBadge status={event.status} />
              </Td>
              <Td>
                <span className="flex items-start gap-1.5 text-xs leading-5 text-muted-foreground">
                  <CalendarDays aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    Du {formatDateTime(event.startAt, event.timezone)}
                    <br />
                    au {formatDateTime(event.endAt, event.timezone)}
                  </span>
                </span>
              </Td>
              <Td>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                  {event.location ?? 'Non renseigné'}
                </span>
              </Td>
              <Td>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
                  {event.managerMembershipId === null ? 'Non assigné' : 'Assigné'}
                </span>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}
