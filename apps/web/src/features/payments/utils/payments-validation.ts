const MONEY_INPUT = /^\d+(?:\.\d{1,2})?$/;

export interface RefundFormValues {
  amount: string;
  reason: string;
}

export interface RefundFormErrors {
  amount?: string;
  reason?: string;
}

export function emptyRefundForm(): RefundFormValues {
  return { amount: '', reason: '' };
}

export function validateRefundForm(values: RefundFormValues): RefundFormErrors {
  const errors: RefundFormErrors = {};
  const amount = values.amount.trim().replace(',', '.');

  if (!MONEY_INPUT.test(amount) || !(Number(amount) > 0)) {
    errors.amount = 'Indiquez un montant positif avec au maximum deux décimales.';
  }

  if (values.reason.trim().length > 255) {
    errors.reason = 'Le motif ne peut pas dépasser 255 caractères.';
  }

  return errors;
}

export function buildRefundPayload(values: RefundFormValues): { amount: string; reason?: string } {
  const amount = values.amount.trim().replace(',', '.');
  const reason = values.reason.trim();

  return reason.length === 0 ? { amount } : { amount, reason };
}
