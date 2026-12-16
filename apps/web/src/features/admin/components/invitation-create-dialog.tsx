import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/form-field';
import { ROLE_LABELS } from '@/lib/labels';
import type { Role } from '@/types/domain';
import type { InvitationCreatePayload } from '@/features/organizations/organizations.types';
import { assignableRoles } from '../utils/admin-permissions';
import { buildInvitationPayload } from '../utils/admin-validation';

interface InvitationCreateDialogProps {
  actorRole: Role;
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (payload: InvitationCreatePayload) => void;
  onClose: () => void;
}

export function InvitationCreateDialog({
  actorRole,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: InvitationCreateDialogProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('VIEWER');
  const [errors, setErrors] = useState<{ email?: string; role?: string }>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = buildInvitationPayload({ email, role }, actorRole);

    setErrors(result.errors);

    if (result.payload !== null) {
      onSubmit(result.payload);
    }
  }

  return (
    <Dialog
      open
      title="Inviter un membre"
      description="Création d’une invitation sécurisée. En V1, aucun fournisseur réel d’email n’est configuré : l’envoi par email n’est pas disponible."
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
          <Button type="submit" form="invitation-create-form" loading={isSubmitting}>
            Créer l’invitation
          </Button>
        </>
      }
    >
      <form id="invitation-create-form" className="space-y-4" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Adresse email"
          htmlFor="invitation-email"
          error={errors.email}
          hint="L’invitation expirera automatiquement et ne pourra plus être acceptée."
          required
        >
          <Input
            id="invitation-email"
            type="email"
            autoComplete="off"
            value={email}
            maxLength={320}
            disabled={isSubmitting}
            aria-invalid={errors.email === undefined ? undefined : true}
            aria-describedby={
              errors.email === undefined ? 'invitation-email-hint' : 'invitation-email-error'
            }
            onChange={(event) => setEmail(event.target.value)}
          />
        </FormField>

        <FormField label="Rôle proposé" htmlFor="invitation-role" error={errors.role} required>
          <Select
            id="invitation-role"
            value={role}
            disabled={isSubmitting}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            {assignableRoles(actorRole).map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </Select>
        </FormField>

        {actorRole === 'ADMIN' ? (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">
            Un administrateur ne peut pas inviter un propriétaire ni modifier un propriétaire
            existant.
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
      </form>
    </Dialog>
  );
}
