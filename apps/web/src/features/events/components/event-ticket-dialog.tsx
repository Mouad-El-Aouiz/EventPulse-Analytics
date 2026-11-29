import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/forms/form-field';
import { Input } from '@/components/ui/input';
import { getApiErrorMessage } from '@/lib/api/messages';
import { notifySuccess } from '@/stores/notification.store';
import type { TicketView } from '../events.types';
import { useCreateTicketMutation, useUpdateTicketMutation } from '../hooks/use-events';

const PRICE_PATTERN = /^\d{1,10}(?:\.\d{1,2})?$/;

interface TicketFormErrors {
  name?: string;
  priceAmount?: string;
}

export function EventTicketDialog({
  open,
  organizationId,
  eventId,
  ticket,
  onClose,
}: {
  open: boolean;
  organizationId: string;
  eventId: string;
  ticket: TicketView | null;
  onClose: () => void;
}) {
  const isEdit = ticket !== null;
  const [name, setName] = useState(ticket?.name ?? '');
  const [price, setPrice] = useState(ticket?.priceAmount ?? '');
  const [errors, setErrors] = useState<TicketFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const createMutation = useCreateTicketMutation(organizationId, eventId);
  const updateMutation = useUpdateTicketMutation(organizationId, eventId);
  const mutation = isEdit ? updateMutation : createMutation;

  function close(): void {
    if (mutation.isPending) {
      return;
    }
    setErrors({});
    setSubmitError(null);
    onClose();
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setSubmitError(null);

    const nextErrors: TicketFormErrors = {};
    const trimmedName = name.trim();
    const normalizedPrice = price.trim().replace(',', '.');

    if (trimmedName.length === 0) {
      nextErrors.name = 'Le nom du tarif est obligatoire.';
    } else if (trimmedName.length > 100) {
      nextErrors.name = 'Le nom ne peut pas dépasser 100 caractères.';
    }

    if (!PRICE_PATTERN.test(normalizedPrice)) {
      nextErrors.priceAmount = 'Indiquez un montant positif avec au maximum deux décimales.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      if (ticket === null) {
        await createMutation.mutateAsync({ name: trimmedName, priceAmount: normalizedPrice });
        notifySuccess('Le tarif a été créé.');
      } else {
        await updateMutation.mutateAsync({
          ticketId: ticket.id,
          payload: { name: trimmedName, priceAmount: normalizedPrice },
        });
        notifySuccess('Le tarif a été mis à jour.');
      }
      setErrors({});
      onClose();
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Le tarif n’a pas pu être enregistré.'));
    }
  }

  return (
    <Dialog
      open={open}
      title={isEdit ? 'Modifier le tarif' : 'Nouveau tarif'}
      description="Le tarif est rattaché à cet événement et utilisé lors des inscriptions."
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button type="submit" form="ticket-form" loading={mutation.isPending}>
            {isEdit ? 'Enregistrer' : 'Créer le tarif'}
          </Button>
        </>
      }
    >
      <form
        id="ticket-form"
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
        <FormField label="Nom du tarif" htmlFor="ticket-name" required error={errors.name}>
          <Input
            id="ticket-name"
            value={name}
            maxLength={100}
            data-autofocus
            onChange={(inputEvent) => {
              setName(inputEvent.target.value);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
            aria-invalid={errors.name !== undefined}
          />
        </FormField>
        <FormField
          label="Prix (EUR)"
          htmlFor="ticket-price"
          required
          error={errors.priceAmount}
          hint="Saisissez 0 pour un tarif gratuit."
        >
          <Input
            id="ticket-price"
            inputMode="decimal"
            value={price}
            placeholder="25.00"
            onChange={(inputEvent) => {
              setPrice(inputEvent.target.value);
              setErrors((current) => ({ ...current, priceAmount: undefined }));
            }}
            aria-invalid={errors.priceAmount !== undefined}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
