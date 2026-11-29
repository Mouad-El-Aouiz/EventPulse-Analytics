const currencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const percentFormatter = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function parseAmount(value: string | number): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

export function formatCurrency(value: string | number): string {
  const amount = parseAmount(value);

  return amount === null ? 'N/A' : currencyFormatter.format(amount);
}

export function formatCompactCurrency(value: string | number): string {
  const amount = parseAmount(value);

  return amount === null ? 'N/A' : compactCurrencyFormatter.format(amount);
}

export function formatNumber(value: number): string {
  return Number.isFinite(value) ? numberFormatter.format(value) : 'N/A';
}

export function formatPercent(value: number): string {
  return Number.isFinite(value) ? `${percentFormatter.format(value)}\u00A0%` : 'N/A';
}

export function formatOptionalAmount(value: string | null): string {
  return value === null ? 'N/A' : formatCurrency(value);
}

export function formatOptionalText(value: string | null | undefined): string {
  return value === null || value === undefined || value.trim().length === 0
    ? 'Non renseigné'
    : value;
}

export function parseMoneyInput(value: string): string | null {
  const normalized = value.trim().replace(',', '.');

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized) || Number(normalized) <= 0) {
    return null;
  }

  return normalized;
}

export function sumAmounts(values: string[]): number {
  return values.reduce((total, value) => total + (parseAmount(value) ?? 0), 0);
}
