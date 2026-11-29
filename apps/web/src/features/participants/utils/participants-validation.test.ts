import { describe, expect, it } from 'vitest';
import {
  buildParticipantPayload,
  emptyParticipantForm,
  participantFieldErrors,
  participantToForm,
  validateParticipantForm,
} from './participants-validation';

describe('participant form validation', () => {
  it('requires names and a valid email', () => {
    const errors = validateParticipantForm(emptyParticipantForm());

    expect(errors).toEqual({
      firstName: 'Le prénom est obligatoire.',
      lastName: 'Le nom est obligatoire.',
      email: 'Indiquez une adresse e-mail valide.',
    });
  });

  it('rejects invalid optional fields', () => {
    const errors = validateParticipantForm({
      firstName: 'Amina',
      lastName: 'Diallo',
      email: 'amina@example.com',
      phone: '0'.repeat(31),
      country: 'FRA',
      region: 'x'.repeat(101),
      city: 'y'.repeat(101),
      birthYear: '1899',
      gender: 'FEMALE',
    });

    expect(errors.phone).toBeDefined();
    expect(errors.country).toBeDefined();
    expect(errors.region).toBeDefined();
    expect(errors.city).toBeDefined();
    expect(errors.birthYear).toBeDefined();
    expect(errors.gender).toBeUndefined();
  });

  it('trims values, normalizes the email and nulls empty fields', () => {
    const payload = buildParticipantPayload({
      firstName: '  Amina ',
      lastName: ' Diallo  ',
      email: ' Amina.Diallo@Example.COM ',
      phone: ' ',
      country: 'fr',
      region: '',
      city: ' Paris ',
      birthYear: '1990',
      gender: '',
    });

    expect(payload).toEqual({
      firstName: 'Amina',
      lastName: 'Diallo',
      email: 'amina.diallo@example.com',
      phone: null,
      country: 'FR',
      region: null,
      city: 'Paris',
      birthYear: 1990,
      gender: null,
    });
  });

  it('maps an existing participant into form values', () => {
    expect(
      participantToForm({
        firstName: 'Amina',
        lastName: 'Diallo',
        email: 'amina@example.com',
        phone: null,
        country: 'FR',
        region: null,
        city: 'Paris',
        birthYear: 1990,
        gender: 'FEMALE',
      }),
    ).toEqual({
      firstName: 'Amina',
      lastName: 'Diallo',
      email: 'amina@example.com',
      phone: '',
      country: 'FR',
      region: '',
      city: 'Paris',
      birthYear: '1990',
      gender: 'FEMALE',
    });
  });

  it('keeps only known API field errors', () => {
    expect(
      participantFieldErrors({
        email: 'Cet e-mail existe déjà.',
        firstName: 'Prénom invalide.',
        unknownField: 'Ignoré.',
      }),
    ).toEqual({
      email: 'Cet e-mail existe déjà.',
      firstName: 'Prénom invalide.',
    });
  });
});
