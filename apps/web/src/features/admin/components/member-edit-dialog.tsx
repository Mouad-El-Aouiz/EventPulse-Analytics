import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/form-field';
import { ROLE_LABELS, MEMBERSHIP_STATUS_LABELS } from '@/lib/labels';
import type { MembershipStatus, Role } from '@/types/domain';
import type {
  MembershipUpdatePayload,
  MembershipView,
} from '@/features/organizations/organizations.types';
import { assignableRoles, wouldRemoveLastOwner } from '../utils/admin-permissions';

interface MemberEditDialogProps {
  member: MembershipView | null;
  members: MembershipView[];
  actorRole: Role;
  currentUserId: string;
  isSubmitting: boolean;
  error: string | null;
  onSave: (membershipId: string, payload: MembershipUpdatePayload) => void;
  onClose: () => void;
}

export function MemberEditDialog({
  member,
  members,
  actorRole,
  currentUserId,
  isSubmitting,
  error,
  onSave,
  onClose,
}: MemberEditDialogProps) {
  const [role, setRole] = useState<Role>('VIEWER');
  const [status, setStatus] = useState<MembershipStatus>('ACTIVE');

  useEffect(() => {
    if (member !== null) {
      setRole(member.role);
      setStatus(member.status);
    }
  }, [member]);

  if (member === null) {
    return null;
  }

  const roles = assignableRoles(actorRole);
  const isSelf = member.userId === currentUserId;
  const changed = role !== member.role || status !== member.status;
  const losesLastOwner = wouldRemoveLastOwner(members, member, role, status);

  function handleSave(): void {
    if (member === null) {
      return;
    }

    const payload: MembershipUpdatePayload = {
      ...(role === member.role ? {} : { role }),
      ...(status === member.status ? {} : { status }),
    };

    onSave(member.id, payload);
  }

  return (
    <Dialog
      open
      title={`Modifier ${member.displayName}`}
      description={`${member.email} — ${ROLE_LABELS[member.role]}`}
      onClose={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Annuler
          </Button>
          <Button loading={isSubmitting} disabled={!changed || losesLastOwner} onClick={handleSave}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Rôle" htmlFor="member-role" required>
          <Select
            id="member-role"
            value={role}
            disabled={isSubmitting}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            {roles.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Statut" htmlFor="member-status" required>
          <Select
            id="member-status"
            value={status}
            disabled={isSubmitting}
            onChange={(event) => setStatus(event.target.value as MembershipStatus)}
          >
            <option value="ACTIVE">{MEMBERSHIP_STATUS_LABELS.ACTIVE}</option>
            <option value="DISABLED">{MEMBERSHIP_STATUS_LABELS.DISABLED}</option>
          </Select>
        </FormField>

        {status === 'DISABLED' && member.status !== 'DISABLED' ? (
          <p className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-xs leading-5 text-warning">
            La désactivation révoque immédiatement les sessions actives de ce membre.
          </p>
        ) : null}

        {isSelf ? (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">
            Vous modifiez votre propre accès. Une réduction de rôle prend effet côté serveur et peut
            vous retirer l’accès aux pages d’administration.
          </p>
        ) : null}

        {losesLastOwner ? (
          <p className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-xs leading-5 text-danger">
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            L’organisation doit conserver au moins un propriétaire actif. Nommez un autre
            propriétaire avant cette modification.
          </p>
        ) : null}

        {error === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
