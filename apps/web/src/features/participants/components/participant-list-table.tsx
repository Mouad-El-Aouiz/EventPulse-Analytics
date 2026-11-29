import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format/dates';
import { GENDER_LABELS } from '@/lib/labels';
import type { ParticipantView } from '../participants.types';

export function ParticipantListTable({ participants }: { participants: ParticipantView[] }) {
  return (
    <TableShell>
      <Table className="min-w-[920px]">
        <THead>
          <tr>
            <Th>Participant</Th>
            <Th>Contact</Th>
            <Th>Localisation</Th>
            <Th>Profil</Th>
            <Th>Créé le</Th>
            <Th>État</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </THead>
        <TBody>
          {participants.map((participant) => {
            const fullName = `${participant.firstName} ${participant.lastName}`.trim();
            const location = [participant.city, participant.region, participant.country]
              .filter((value): value is string => value !== null && value.length > 0)
              .join(', ');

            return (
              <Tr key={participant.id}>
                <Td>
                  <Link
                    to={`/participants/${participant.id}`}
                    className="font-medium text-foreground underline-offset-4 hover:text-brand-700 hover:underline"
                  >
                    {fullName}
                  </Link>
                </Td>
                <Td>
                  <div className="flex flex-col gap-0.5">
                    <span>{participant.email}</span>
                    <span className="text-xs text-muted-foreground">
                      {participant.phone ?? 'Téléphone non renseigné'}
                    </span>
                  </div>
                </Td>
                <Td className="text-muted-foreground">{location.length === 0 ? '—' : location}</Td>
                <Td>
                  <div className="flex flex-col gap-0.5 text-xs">
                    <span>
                      {participant.birthYear === null
                        ? 'Année non renseignée'
                        : `Né(e) en ${participant.birthYear}`}
                    </span>
                    <span className="text-muted-foreground">
                      {participant.gender === null
                        ? 'Genre non renseigné'
                        : GENDER_LABELS[participant.gender]}
                    </span>
                  </div>
                </Td>
                <Td className="text-xs text-muted-foreground">
                  {formatDateTime(participant.createdAt)}
                </Td>
                <Td>
                  {participant.anonymizedAt !== null ? (
                    <Badge tone="warning">Anonymisé</Badge>
                  ) : participant.mergedIntoParticipantId !== null ? (
                    <Badge tone="muted">Fusionné</Badge>
                  ) : participant.erasedAt !== null ? (
                    <Badge tone="danger">Effacé</Badge>
                  ) : (
                    <Badge tone="success">Actif</Badge>
                  )}
                </Td>
                <Td>
                  <div className="flex justify-end">
                    <Link
                      to={`/participants/${participant.id}`}
                      className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                    >
                      Consulter
                    </Link>
                  </div>
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </Table>
    </TableShell>
  );
}
