import type { EventStatus, EventType } from '@/types/domain';
import { zonedDateTimeToIso } from '@/lib/format/dates';
import type { EventUpdatePayload, EventWritePayload } from '../events.types';

export interface EventFormValues {
  name: string;
  type: EventType;
  timezone: string;
  startLocal: string;
  endLocal: string;
  location: string;
  description: string;
  checkInOpensOffsetMinutes: string;
  checkInClosesOffsetMinutes: string;
}

export type EventFormErrors = Partial<Record<keyof EventFormValues, string>>;

export function isValidTimezone(value: string): boolean {
  if (value.trim().length === 0 || value.length > 64) {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function parseOffset(value: string): number | null {
  if (!/^-?\d+$/.test(value.trim())) {
    return null;
  }

  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= -525_600 && parsed <= 525_600 ? parsed : null;
}

export function validateEventForm(
  values: EventFormValues,
  options: { schedulingFrozen: boolean; typeFrozen: boolean },
): { errors: EventFormErrors; startAt?: string; endAt?: string; opens?: number; closes?: number } {
  const errors: EventFormErrors = {};
  const name = values.name.trim();

  if (name.length === 0) {
    errors.name = 'Le nom est obligatoire.';
  } else if (name.length > 200) {
    errors.name = 'Le nom ne peut pas dépasser 200 caractères.';
  }

  if (
    !options.typeFrozen &&
    !['EXHIBITION', 'CONFERENCE', 'WORKSHOP', 'TRADE_SHOW', 'OTHER'].includes(values.type)
  ) {
    errors.type = 'Sélectionnez un type d’événement.';
  }

  if (!options.schedulingFrozen) {
    if (!isValidTimezone(values.timezone)) {
      errors.timezone = 'Indiquez un fuseau IANA valide, par exemple Europe/Paris.';
    }

    const startAt = isValidTimezone(values.timezone)
      ? zonedDateTimeToIso(values.startLocal, values.timezone)
      : null;
    const endAt = isValidTimezone(values.timezone)
      ? zonedDateTimeToIso(values.endLocal, values.timezone)
      : null;

    if (startAt === null) {
      errors.startLocal = 'La date de début est obligatoire et doit être valide.';
    }

    if (endAt === null) {
      errors.endLocal = 'La date de fin est obligatoire et doit être valide.';
    }

    if (startAt !== null && endAt !== null && new Date(endAt) <= new Date(startAt)) {
      errors.endLocal = 'La date de fin doit être postérieure à la date de début.';
    }

    const opens = parseOffset(values.checkInOpensOffsetMinutes);
    const closes = parseOffset(values.checkInClosesOffsetMinutes);

    if (opens === null) {
      errors.checkInOpensOffsetMinutes = 'Indiquez un nombre entier de minutes valide.';
    }

    if (closes === null) {
      errors.checkInClosesOffsetMinutes = 'Indiquez un nombre entier de minutes valide.';
    }

    if (opens !== null && closes !== null && opens > closes) {
      errors.checkInClosesOffsetMinutes =
        'La fermeture du check-in doit être postérieure à son ouverture.';
    }

    if (values.location.length > 255) {
      errors.location = 'Le lieu ne peut pas dépasser 255 caractères.';
    }

    if (values.description.length > 10_000) {
      errors.description = 'La description ne peut pas dépasser 10 000 caractères.';
    }

    return {
      errors,
      ...(startAt === null ? {} : { startAt }),
      ...(endAt === null ? {} : { endAt }),
      ...(opens === null ? {} : { opens }),
      ...(closes === null ? {} : { closes }),
    };
  }

  if (values.location.length > 255) {
    errors.location = 'Le lieu ne peut pas dépasser 255 caractères.';
  }

  if (values.description.length > 10_000) {
    errors.description = 'La description ne peut pas dépasser 10 000 caractères.';
  }

  return { errors };
}

export function buildEventCreatePayload(
  values: EventFormValues,
  parsed: { startAt: string; endAt: string; opens: number; closes: number },
): EventWritePayload {
  return {
    name: values.name.trim(),
    type: values.type,
    startAt: parsed.startAt,
    endAt: parsed.endAt,
    timezone: values.timezone.trim(),
    location: values.location.trim().length === 0 ? null : values.location.trim(),
    description: values.description.trim().length === 0 ? null : values.description.trim(),
    checkInOpensOffsetMinutes: parsed.opens,
    checkInClosesOffsetMinutes: parsed.closes,
  };
}

export function buildEventUpdatePayload(
  values: EventFormValues,
  parsed: { startAt?: string; endAt?: string; opens?: number; closes?: number },
  options: { schedulingFrozen: boolean; typeFrozen: boolean },
): EventUpdatePayload {
  return {
    name: values.name.trim(),
    ...(options.typeFrozen ? {} : { type: values.type }),
    ...(options.schedulingFrozen
      ? {}
      : {
          startAt: parsed.startAt,
          endAt: parsed.endAt,
          timezone: values.timezone.trim(),
          checkInOpensOffsetMinutes: parsed.opens,
          checkInClosesOffsetMinutes: parsed.closes,
        }),
    location: values.location.trim().length === 0 ? null : values.location.trim(),
    description: values.description.trim().length === 0 ? null : values.description.trim(),
  };
}

export function statusFreezesScheduling(status: EventStatus): boolean {
  return (
    status === 'ONGOING' ||
    status === 'COMPLETED' ||
    status === 'ARCHIVED' ||
    status === 'CANCELLED'
  );
}

export function statusFreezesType(status: EventStatus): boolean {
  return status !== 'DRAFT' && status !== 'PUBLISHED';
}

export function mapEventFieldErrors(fieldErrors: Record<string, string>): EventFormErrors {
  const mapping: Record<string, keyof EventFormValues> = {
    name: 'name',
    type: 'type',
    timezone: 'timezone',
    startAt: 'startLocal',
    endAt: 'endLocal',
    location: 'location',
    description: 'description',
    checkInOpensOffsetMinutes: 'checkInOpensOffsetMinutes',
    checkInClosesOffsetMinutes: 'checkInClosesOffsetMinutes',
  };
  const errors: EventFormErrors = {};

  for (const [field, message] of Object.entries(fieldErrors)) {
    const target = mapping[field];

    if (target !== undefined && errors[target] === undefined) {
      errors[target] = message;
    }
  }

  return errors;
}
