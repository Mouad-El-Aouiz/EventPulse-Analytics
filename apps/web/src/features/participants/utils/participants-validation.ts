import type { Gender } from '@/types/domain';
import type { ParticipantUpdatePayload, ParticipantWritePayload } from '../participants.types';

export interface ParticipantFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  region: string;
  city: string;
  birthYear: string;
  gender: Gender | '';
}

export type ParticipantFormErrors = Partial<Record<keyof ParticipantFormValues, string>>;

const GENDERS: Gender[] = ['FEMALE', 'MALE', 'NON_BINARY', 'UNDISCLOSED', 'UNKNOWN'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emptyParticipantForm(): ParticipantFormValues {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: '',
    region: '',
    city: '',
    birthYear: '',
    gender: '',
  };
}

export function participantToForm(participant: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  birthYear: number | null;
  gender: Gender | null;
}): ParticipantFormValues {
  return {
    firstName: participant.firstName,
    lastName: participant.lastName,
    email: participant.email,
    phone: participant.phone ?? '',
    country: participant.country ?? '',
    region: participant.region ?? '',
    city: participant.city ?? '',
    birthYear: participant.birthYear === null ? '' : String(participant.birthYear),
    gender: participant.gender ?? '',
  };
}

export function validateParticipantForm(values: ParticipantFormValues): ParticipantFormErrors {
  const errors: ParticipantFormErrors = {};
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const country = values.country.trim().toUpperCase();
  const region = values.region.trim();
  const city = values.city.trim();
  const birthYear = values.birthYear.trim();

  if (firstName.length === 0) {
    errors.firstName = 'Le prénom est obligatoire.';
  } else if (firstName.length > 100) {
    errors.firstName = 'Le prénom ne peut pas dépasser 100 caractères.';
  }

  if (lastName.length === 0) {
    errors.lastName = 'Le nom est obligatoire.';
  } else if (lastName.length > 100) {
    errors.lastName = 'Le nom ne peut pas dépasser 100 caractères.';
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 320) {
    errors.email = 'Indiquez une adresse e-mail valide.';
  }

  if (phone.length > 30) {
    errors.phone = 'Le téléphone ne peut pas dépasser 30 caractères.';
  }

  if (country.length > 0 && !/^[A-Z]{2}$/.test(country)) {
    errors.country = 'Utilisez un code pays ISO à deux lettres, par exemple FR.';
  }

  if (region.length > 100) {
    errors.region = 'La région ne peut pas dépasser 100 caractères.';
  }

  if (city.length > 100) {
    errors.city = 'La ville ne peut pas dépasser 100 caractères.';
  }

  if (birthYear.length > 0) {
    const parsed = Number(birthYear);

    if (!/^\d{4}$/.test(birthYear) || !Number.isInteger(parsed) || parsed < 1900 || parsed > 2100) {
      errors.birthYear = 'Indiquez une année entre 1900 et 2100.';
    }
  }

  if (values.gender !== '' && !GENDERS.includes(values.gender)) {
    errors.gender = 'Sélectionnez une valeur de genre proposée.';
  }

  return errors;
}

export function buildParticipantPayload(values: ParticipantFormValues): ParticipantWritePayload {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: values.phone.trim().length === 0 ? null : values.phone.trim(),
    country: values.country.trim().length === 0 ? null : values.country.trim().toUpperCase(),
    region: values.region.trim().length === 0 ? null : values.region.trim(),
    city: values.city.trim().length === 0 ? null : values.city.trim(),
    birthYear: values.birthYear.trim().length === 0 ? null : Number(values.birthYear.trim()),
    gender: values.gender === '' ? null : values.gender,
  };
}

export function participantFieldErrors(fieldErrors: Record<string, string>): ParticipantFormErrors {
  const allowed = new Set<keyof ParticipantFormValues>([
    'firstName',
    'lastName',
    'email',
    'phone',
    'country',
    'region',
    'city',
    'birthYear',
    'gender',
  ]);
  const errors: ParticipantFormErrors = {};

  for (const [field, message] of Object.entries(fieldErrors)) {
    if (allowed.has(field as keyof ParticipantFormValues)) {
      errors[field as keyof ParticipantFormValues] = message;
    }
  }

  return errors;
}

export function participantUpdatePayload(values: ParticipantFormValues): ParticipantUpdatePayload {
  return buildParticipantPayload(values);
}
