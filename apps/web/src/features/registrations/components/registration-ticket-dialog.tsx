import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/forms/form-field';
import { Select } from '@/components/ui/select';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatCurrency } from '@/lib/format/money';
import { notifySuccess } from '@/stores/notification.store';
import { useEventTicketsQuery } from '@/features/events/hooks/use-events';
import { useUpdateRegistrationMutation } from '../hooks/use-registrations';

export function RegistrationTicketDialog({
  open,
  organizationId,
  registrationId,
  eventId,
  currentTicketId,
  onClose,
}: {
  open: boolean;
  organizationId: string;
  registrationId: string;
  eventId: string;
  currentTicketId: string;
  onClose: () => void;
}) {
  const [ticketId, setTicketId] = useState(currentTicketId);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const ticketsQuery = useEventTicketsQuery(organizationId, eventId, open);
  const tickets = useMemo(
    () => ticketsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [ticketsQuery.data],
  );
  const updateMutation = useUpdateRegistrationMutation(organizationId, registrationId);

  function close(): void {
    if (updateMutation.isPending) {
      return;
    }
    setError(null);
    setSubmitError(null);
    onClose();
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setSubmitError(null);

    if (ticketId.length === 0) {
      setError('Sélectionnez un tarif.');
      return;
    }

    try {
      await updateMutation.mutateAsync({ ticketId });
      notifySuccess('Le tarif de l’inscription a été mis à jour.');
      setError(null);
      onClose();
    } catch (mutationError) {
      setSubmitError(
        getApiErrorMessage(mutationError, 'Le tarif de l’inscription n’a pas pu être modifié.'),
      );
    }
  }

  return (
    <Dialog
      open={open}
      title="Changer le tarif"
      description="Seuls les tarifs du même événement sont acceptés par le backend."
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={updateMutation.isPending}>
            Annuler
          </Button>
          <Button
            type="submit"
            form="registration-ticket-form"
            loading={updateMutation.isPending}
            disabled={tickets.length === 0}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        id="registration-ticket-form"
        onSubmit={(formEvent) => void handleSubmit(formEvent)}
        noValidate
        className="space-y-4"
      >
        {submitError === null ? null : (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {submitError}
          </p>
        )}

        {ticketsQuery.isError ? (
          <p
            className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {getApiErrorMessage(
              ticketsQuery.error,
              'Les tarifs de cet événement n’ont pas pu être chargés.',
            )}
          </p>
        ) : null}

        <FormField
          label="Tarif"
          htmlFor="registration-ticket"
          required
          error={error ?? undefined}
          hint={
            ticketsQuery.isPending
              ? 'Chargement des tarifs…'
              : tickets.length === 0 && ticketsQuery.isSuccess
                ? 'Aucun tarif disponible pour cet événement.'
                : undefined
          }
        >
          <Select
            id="registration-ticket"
            value={ticketId}
            disabled={ticketsQuery.isPending || tickets.length === 0}
            aria-invalid={error !== undefined}
            onChange={(selectEvent) => {
              setTicketId(selectEvent.target.value);
              setError(null);
            }}
          >
            <option value="">Sélectionner un tarif</option>
            {tickets.map((ticket) => (
              <option key={ticket.id} value={ticket.id}>
                {ticket.name} — {formatCurrency(ticket.priceAmount)}
              </option>
            ))}
          </Select>
        </FormField>
      </form>
    </Dialog>
  );
}
