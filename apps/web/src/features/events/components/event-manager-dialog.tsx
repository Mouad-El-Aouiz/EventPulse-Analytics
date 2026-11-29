import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/forms/form-field';
import { Select } from '@/components/ui/select';
import { LoadingLine } from '@/components/feedback/states';
import { getApiErrorMessage } from '@/lib/api/messages';
import { ROLE_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/stores/notification.store';
import { useMembersQuery } from '@/features/organizations/hooks/use-organizations';
import type { EventView } from '../events.types';
import { useAssignManagerMutation } from '../hooks/use-events';

export function EventManagerDialog({
  open,
  organizationId,
  event,
  onClose,
}: {
  open: boolean;
  organizationId: string;
  event: EventView;
  onClose: () => void;
}) {
  const membersQuery = useMembersQuery(organizationId, open);
  const assignMutation = useAssignManagerMutation(organizationId, event.id);
  const [selected, setSelected] = useState(event.managerMembershipId ?? '');
  const [error, setError] = useState<string | null>(null);

  const candidates = (membersQuery.data ?? []).filter(
    (member) => member.role === 'EVENT_MANAGER' && member.status === 'ACTIVE',
  );
  const currentIsCandidate = candidates.some(
    (member) => member.id === (event.managerMembershipId ?? ''),
  );

  function close(): void {
    if (assignMutation.isPending) {
      return;
    }
    setError(null);
    onClose();
  }

  async function handleSave(): Promise<void> {
    setError(null);

    try {
      await assignMutation.mutateAsync(selected.length === 0 ? null : selected);
      notifySuccess(
        selected.length === 0 ? 'L’affectation a été retirée.' : 'Le responsable a été affecté.',
      );
      onClose();
    } catch (assignError) {
      setError(getApiErrorMessage(assignError, 'L’affectation n’a pas pu être enregistrée.'));
    }
  }

  return (
    <Dialog
      open={open}
      title="Responsable de l’événement"
      description="Seuls les membres actifs avec le rôle Responsable événement peuvent être affectés."
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={assignMutation.isPending}>
            Annuler
          </Button>
          <Button onClick={() => void handleSave()} loading={assignMutation.isPending}>
            Enregistrer l’affectation
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        )}

        {membersQuery.isPending ? (
          <LoadingLine message="Chargement des membres…" />
        ) : membersQuery.isError ? (
          <div className="space-y-3">
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(membersQuery.error, 'Les membres n’ont pas pu être chargés.')}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void membersQuery.refetch();
              }}
            >
              Réessayer
            </Button>
          </div>
        ) : (
          <FormField label="Responsable affecté" htmlFor="event-manager">
            <Select
              id="event-manager"
              value={selected}
              onChange={(selectEvent) => setSelected(selectEvent.target.value)}
            >
              <option value="">Aucun responsable</option>
              {event.managerMembershipId !== null && !currentIsCandidate ? (
                <option value={event.managerMembershipId}>Responsable actuel (indisponible)</option>
              ) : null}
              {candidates.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName} — {member.email} ({ROLE_LABELS[member.role]})
                </option>
              ))}
            </Select>
          </FormField>
        )}

        {!membersQuery.isPending && !membersQuery.isError && candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun membre actif avec le rôle Responsable événement n’est disponible dans
            l’organisation.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
