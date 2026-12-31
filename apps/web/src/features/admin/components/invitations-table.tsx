import { Ban, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { InvitationStatusBadge, RoleBadge } from '@/components/domain/status-badges';
import type { InvitationView } from '@/features/organizations/organizations.types';
import { formatDateTime } from '@/lib/format/dates';

interface InvitationsTableProps {
  invitations: InvitationView[];
  isRevoking: boolean;
  isResending: boolean;
  canResend: boolean;
  onRevoke: (invitation: InvitationView) => void;
  onResend: (invitation: InvitationView) => void;
}

function mailStatusLabel(status: InvitationView['mailStatus']): string {
  switch (status) {
    case 'PENDING':
      return 'En attente';
    case 'SENT':
      return 'Envoyé';
    case 'FAILED':
      return 'Échec';
    default:
      return 'Non disponible';
  }
}

export function InvitationsTable({
  invitations,
  isRevoking,
  isResending,
  canResend,
  onRevoke,
  onResend,
}: InvitationsTableProps) {
  return (
    <TableShell>
      <Table>
        <THead>
          <Tr>
            <Th>Email invité</Th>
            <Th>Rôle</Th>
            <Th>Statut</Th>
            <Th>Email</Th>
            <Th>Expiration</Th>
            <Th>Créée le</Th>
            <Th className="text-right">Actions</Th>
          </Tr>
        </THead>
        <TBody>
          {invitations.map((invitation) => (
            <Tr key={invitation.id}>
              <Td className="break-all font-medium">{invitation.email}</Td>
              <Td>
                <RoleBadge role={invitation.role} />
              </Td>
              <Td>
                <InvitationStatusBadge status={invitation.status} />
              </Td>
              <Td>
                <span
                  className={
                    invitation.mailStatus === 'FAILED'
                      ? 'text-xs font-medium text-danger'
                      : 'text-xs text-muted-foreground'
                  }
                >
                  {mailStatusLabel(invitation.mailStatus)}
                </span>
              </Td>
              <Td className="whitespace-nowrap text-xs text-muted-foreground">
                {formatDateTime(invitation.expiresAt)}
              </Td>
              <Td className="whitespace-nowrap text-xs text-muted-foreground">
                {formatDateTime(invitation.createdAt)}
              </Td>
              <Td>
                <div className="flex flex-wrap justify-end gap-2">
                  {canResend &&
                  invitation.status === 'PENDING' &&
                  invitation.mailStatus === 'FAILED' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={isResending}
                      disabled={isRevoking}
                      icon={<RefreshCw className="size-3.5" />}
                      aria-label={`Renvoyer l’invitation à ${invitation.email}`}
                      onClick={() => onResend(invitation)}
                    >
                      Renvoyer
                    </Button>
                  ) : null}

                  {invitation.status === 'PENDING' ? (
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="sm"
                      loading={isRevoking}
                      disabled={isResending}
                      icon={<Ban className="size-3.5" />}
                      aria-label={`Révoquer l’invitation de ${invitation.email}`}
                      onClick={() => onRevoke(invitation)}
                    >
                      Révoquer
                    </Button>
                  ) : null}

                  {invitation.status !== 'PENDING' ||
                  !canResend ||
                  invitation.mailStatus !== 'FAILED' ? (
                    invitation.status !== 'PENDING' ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : null
                  ) : null}
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}
