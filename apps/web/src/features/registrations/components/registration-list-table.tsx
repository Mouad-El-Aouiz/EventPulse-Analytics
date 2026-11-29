import { Link } from 'react-router-dom';
import { RegistrationStatusBadge } from '@/components/domain/status-badges';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format/dates';
import { formatCurrency } from '@/lib/format/money';
import { REGISTRATION_SOURCE_LABELS } from '@/lib/labels';
import type { RegistrationView } from '../registrations.types';

export function RegistrationListTable({ registrations }: { registrations: RegistrationView[] }) {
  return (
    <TableShell>
      <Table className="min-w-[960px]">
        <THead>
          <tr>
            <Th>Participant</Th>
            <Th>Événement</Th>
            <Th>Tarif</Th>
            <Th>Statut</Th>
            <Th>Source</Th>
            <Th>Inscrit le</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </THead>
        <TBody>
          {registrations.map((registration) => (
            <Tr key={registration.id}>
              <Td>
                <Link
                  to={`/participants/${registration.participant.id}`}
                  className="font-medium text-foreground underline-offset-4 hover:text-brand-700 hover:underline"
                >
                  {registration.participant.firstName} {registration.participant.lastName}
                </Link>
                <div className="text-xs text-muted-foreground">
                  {registration.participant.email}
                </div>
              </Td>
              <Td>
                <Link
                  to={`/events/${registration.event.id}`}
                  className="underline-offset-4 hover:text-brand-700 hover:underline"
                >
                  {registration.event.name}
                </Link>
              </Td>
              <Td>
                <div className="flex flex-col gap-0.5">
                  <span>{registration.ticket.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatCurrency(registration.ticket.priceAmount)}
                  </span>
                </div>
              </Td>
              <Td>
                <RegistrationStatusBadge status={registration.status} />
              </Td>
              <Td className="text-xs text-muted-foreground">
                {REGISTRATION_SOURCE_LABELS[registration.source]}
              </Td>
              <Td className="text-xs text-muted-foreground">
                {formatDateTime(registration.registeredAt)}
              </Td>
              <Td>
                <div className="flex justify-end">
                  <Link
                    to={`/registrations/${registration.id}`}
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
