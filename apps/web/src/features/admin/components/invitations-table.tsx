import { Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { InvitationStatusBadge, RoleBadge } from '@/components/domain/status-badges';
import type { InvitationView } from '@/features/organizations/organizations.types';
import { formatDateTime } from '@/lib/format/dates';

interface InvitationsTableProps {
  invitations: InvitationView[];
  isRevoking: boolean;
  onRevoke: (invitation: InvitationView) => void;
}

export function InvitationsTable({ invitations, isRevoking, onRevoke }: InvitationsTableProps) {
  return (
    <TableShell>
      <Table>
        <THead>
          <Tr>
            <Th>Email invité</Th>
            <Th>Rôle</Th>
            <Th>Statut</Th>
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
              <Td className="whitespace-nowrap text-xs text-muted-foreground">
                {formatDateTime(invitation.expiresAt)}
              </Td>
              <Td className="whitespace-nowrap text-xs text-muted-foreground">
                {formatDateTime(invitation.createdAt)}
              </Td>
              <Td>
                <div className="flex justify-end">
                  {invitation.status === 'PENDING' ? (
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="sm"
                      loading={isRevoking}
                      icon={<Ban className="size-3.5" />}
                      aria-label={`Révoquer l’invitation de ${invitation.email}`}
                      onClick={() => onRevoke(invitation)}
                    >
                      Révoquer
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableShell>
  );
}
