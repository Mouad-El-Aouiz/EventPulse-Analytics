import { Lock, Pencil, UserMinus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableShell, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { MembershipStatusBadge, RoleBadge } from '@/components/domain/status-badges';
import type { Role } from '@/types/domain';
import type { MembershipView } from '@/features/organizations/organizations.types';
import { formatDate } from '@/lib/format/dates';
import { canManageMember, isLastActiveOwner } from '../utils/admin-permissions';

interface MembersTableProps {
  members: MembershipView[];
  allMembers: MembershipView[];
  currentUserId: string;
  actorRole: Role;
  onEdit: (member: MembershipView) => void;
  onRemove: (member: MembershipView) => void;
}

export function MembersTable({
  members,
  allMembers,
  currentUserId,
  actorRole,
  onEdit,
  onRemove,
}: MembersTableProps) {
  return (
    <TableShell>
      <Table>
        <THead>
          <Tr>
            <Th>Membre</Th>
            <Th>Rôle</Th>
            <Th>Statut</Th>
            <Th>Membre depuis</Th>
            <Th className="text-right">Actions</Th>
          </Tr>
        </THead>
        <TBody>
          {members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const manageable = canManageMember(actorRole, member);
            const lastOwner = isLastActiveOwner(allMembers, member);

            return (
              <Tr key={member.id}>
                <Td>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="font-medium text-foreground">{member.displayName}</p>
                    {isSelf ? (
                      <Badge tone="neutral" withDot={false}>
                        Vous
                      </Badge>
                    ) : null}
                    {lastOwner ? (
                      <Badge tone="warning" withDot={false}>
                        Dernier propriétaire actif
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 break-all text-xs text-muted-foreground">{member.email}</p>
                </Td>
                <Td>
                  <RoleBadge role={member.role} />
                </Td>
                <Td>
                  <MembershipStatusBadge status={member.status} />
                </Td>
                <Td className="whitespace-nowrap text-xs text-muted-foreground">
                  {formatDate(member.joinedAt)}
                </Td>
                <Td>
                  <div className="flex items-center justify-end gap-2">
                    {manageable && !lastOwner ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={<Pencil className="size-3.5" />}
                          aria-label={`Modifier ${member.displayName}`}
                          onClick={() => onEdit(member)}
                        >
                          Modifier
                        </Button>
                        {member.status === 'ACTIVE' ? (
                          <Button
                            type="button"
                            variant="danger-outline"
                            size="sm"
                            icon={<UserMinus className="size-3.5" />}
                            aria-label={`Retirer ${member.displayName}`}
                            onClick={() => onRemove(member)}
                          >
                            Retirer
                          </Button>
                        ) : null}
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Lock aria-hidden="true" className="size-3.5" />
                        {lastOwner ? 'Compte protégé' : 'Réservé au propriétaire'}
                      </span>
                    )}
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
