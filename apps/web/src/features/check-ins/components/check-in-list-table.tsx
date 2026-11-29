import { Link } from 'react-router-dom';
import { CheckInStatusBadge } from '@/components/domain/status-badges';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format/dates';
import {
  CHECK_IN_REASON_LABELS,
  CHECK_IN_SOURCE_LABELS,
  REGISTRATION_STATUS_LABELS,
} from '@/lib/labels';
import type { CheckInView } from '../check-ins.types';

function ParticipantCell({ checkIn }: { checkIn: CheckInView }) {
  if (checkIn.participant === null) {
    return <span className="text-muted-foreground">Participant introuvable</span>;
  }

  return (
    <Link
      to={`/participants/${checkIn.participant.id}`}
      className="font-medium text-foreground underline-offset-4 hover:text-brand-700 hover:underline"
    >
      {checkIn.participant.firstName} {checkIn.participant.lastName}
    </Link>
  );
}

export function CheckInListTable({ checkIns }: { checkIns: CheckInView[] }) {
  return (
    <TableShell>
      <Table className="min-w-[1000px]">
        <THead>
          <tr>
            <Th>Participant</Th>
            <Th>Événement</Th>
            <Th>Inscription</Th>
            <Th>Statut</Th>
            <Th>Motif</Th>
            <Th>Source</Th>
            <Th>Check-in</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </THead>
        <TBody>
          {checkIns.map((checkIn) => (
            <Tr key={checkIn.id}>
              <Td>
                <ParticipantCell checkIn={checkIn} />
              </Td>
              <Td>
                {checkIn.event === null ? (
                  <span className="text-muted-foreground">Événement introuvable</span>
                ) : (
                  <Link
                    to={`/events/${checkIn.event.id}`}
                    className="underline-offset-4 hover:text-brand-700 hover:underline"
                  >
                    {checkIn.event.name}
                  </Link>
                )}
              </Td>
              <Td className="text-xs">
                {checkIn.registration === null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    <Link
                      to={`/registrations/${checkIn.registration.id}`}
                      className="font-medium text-brand-700 underline-offset-4 hover:underline"
                    >
                      Consulter
                    </Link>
                    <span className="text-muted-foreground">
                      {REGISTRATION_STATUS_LABELS[checkIn.registration.status]}
                    </span>
                  </div>
                )}
              </Td>
              <Td>
                <CheckInStatusBadge status={checkIn.status} />
              </Td>
              <Td className="text-xs text-muted-foreground">
                {checkIn.reason === null ? '—' : CHECK_IN_REASON_LABELS[checkIn.reason]}
              </Td>
              <Td className="text-xs text-muted-foreground">
                {CHECK_IN_SOURCE_LABELS[checkIn.source]}
              </Td>
              <Td className="text-xs text-muted-foreground">
                {formatDateTime(checkIn.checkedInAt)}
              </Td>
              <Td>
                <div className="flex justify-end">
                  <Link
                    to={`/check-ins/${checkIn.id}`}
                    className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                  >
                    Consulter
                  </Link>
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}
