import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormField } from '@/components/forms/form-field';
import { Input } from '@/components/ui/input';
import { getApiErrorMessage } from '@/lib/api/messages';
import { formatCurrency } from '@/lib/format/money';
import { notifySuccess } from '@/stores/notification.store';
import { useCreateRefundMutation } from '../hooks/use-payments';
import {
  buildRefundPayload,
  emptyRefundForm,
  validateRefundForm,
  type RefundFormErrors,
  type RefundFormValues,
} from '../utils/payments-validation';

export function RefundCreateDialog({
  open,
  organizationId,
  transactionId,
  transactionAmount,
  onClose,
}: {
  open: boolean;
  organizationId: string;
  transactionId: string;
  transactionAmount: string;
  onClose: () => void;
}) {
  const [values, setValues] = useState<RefundFormValues>(emptyRefundForm);
  const [errors, setErrors] = useState<RefundFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createMutation = useCreateRefundMutation(organizationId, transactionId);

  function update<K extends keyof RefundFormValues>(field: K, value: RefundFormValues[K]): void {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function close(): void {
    if (createMutation.isPending) {
      return;
    }
    setErrors({});
    setSubmitError(null);
    setValues(emptyRefundForm());
    onClose();
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setSubmitError(null);

    const nextErrors = validateRefundForm(values);

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      await createMutation.mutateAsync(buildRefundPayload(values));
      notifySuccess('Le remboursement a été enregistré.');
      setValues(emptyRefundForm());
      onClose();
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Le remboursement n’a pas pu être enregistré.'));
    }
  }

  return (
    <Dialog
      open={open}
      title="Enregistrer un remboursement"
      description={`Transaction payée de ${formatCurrency(transactionAmount)}. Le backend contrôle que le cumul des remboursements ne dépasse pas le montant payé.`}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={createMutation.isPending}>
            Annuler
          </Button>
          <Button
            type="submit"
            form="refund-form"
            variant="danger"
            loading={createMutation.isPending}
          >
            Enregistrer le remboursement
          </Button>
        </>
      }
    >
      <form
        id="refund-form"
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

        <p
          className="rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-xs leading-5 text-warning"
          role="status"
        >
          Un remboursement est définitif : il ne peut être ni annulé ni modifié depuis l’interface.
        </p>

        <FormField
          label="Montant (EUR)"
          htmlFor="refund-amount"
          required
          error={errors.amount}
          hint="Montant positif, deux décimales maximum."
        >
          <Input
            id="refund-amount"
            inputMode="decimal"
            placeholder={transactionAmount}
            value={values.amount}
            data-autofocus
            aria-invalid={errors.amount !== undefined}
            onChange={(inputEvent) => update('amount', inputEvent.target.value)}
          />
        </FormField>

        <FormField
          label="Motif"
          htmlFor="refund-reason"
          error={errors.reason}
          hint="Optionnel, 255 caractères maximum. Visible dans le journal d’audit."
        >
          <Input
            id="refund-reason"
            value={values.reason}
            maxLength={255}
            aria-invalid={errors.reason !== undefined}
            onChange={(inputEvent) => update('reason', inputEvent.target.value)}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
