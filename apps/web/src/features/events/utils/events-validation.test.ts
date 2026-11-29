import { describe, expect, it } from 'vitest';
import {
  buildEventCreatePayload,
  buildEventUpdatePayload,
  mapEventFieldErrors,
  statusFreezesScheduling,
  statusFreezesType,
  validateEventForm,
  type EventFormValues,
} from './events-validation';

function validValues(overrides: Partial<EventFormValues> = {}): EventFormValues {
  return {
    name: '  Salon Tech  ',
    type: 'CONFERENCE',
    timezone: 'Europe/Paris',
    startLocal: '2026-06-10T09:00',
    endLocal: '2026-06-11T18:00',
    location: '  Paris ',
    description: '  Une journée de conférences.  ',
    checkInOpensOffsetMinutes: '-120',
    checkInClosesOffsetMinutes: '120',
    ...overrides,
  };
}

describe('event form validation', () => {
  it('accepts a valid form and converts zoned local dates to ISO instants', () => {
    const result = validateEventForm(validValues(), {
      schedulingFrozen: false,
      typeFrozen: false,
    });

    expect(result.errors).toEqual({});
    expect(result.startAt).toBe('2026-06-10T07:00:00.000Z');
    expect(result.endAt).toBe('2026-06-11T16:00:00.000Z');
    expect(result.opens).toBe(-120);
    expect(result.closes).toBe(120);
  });

  it('rejects an end date anterior to the start date', () => {
    const result = validateEventForm(
      validValues({ startLocal: '2026-06-12T09:00', endLocal: '2026-06-11T18:00' }),
      { schedulingFrozen: false, typeFrozen: false },
    );

    expect(result.errors.endLocal).toBe('La date de fin doit être postérieure à la date de début.');
  });

  it('rejects an invalid IANA timezone and skips date parsing', () => {
    const result = validateEventForm(validValues({ timezone: 'Mars/Olympus' }), {
      schedulingFrozen: false,
      typeFrozen: false,
    });

    expect(result.errors.timezone).toContain('fuseau IANA valide');
    expect(result.errors.startLocal).toBeDefined();
    expect(result.startAt).toBeUndefined();
  });

  it('rejects a check-in window that closes before it opens', () => {
    const result = validateEventForm(
      validValues({ checkInOpensOffsetMinutes: '60', checkInClosesOffsetMinutes: '-60' }),
      { schedulingFrozen: false, typeFrozen: false },
    );

    expect(result.errors.checkInClosesOffsetMinutes).toContain('postérieure à son ouverture');
  });

  it('does not validate frozen scheduling fields', () => {
    const result = validateEventForm(
      validValues({
        timezone: '',
        startLocal: '',
        endLocal: '',
        checkInOpensOffsetMinutes: 'abc',
      }),
      { schedulingFrozen: true, typeFrozen: true },
    );

    expect(result.errors).toEqual({});
    expect(result.startAt).toBeUndefined();
  });

  it('trims values and maps empty optional fields to null in the create payload', () => {
    const values = validValues({ location: '  ', description: '   ' });
    const parsed = validateEventForm(values, { schedulingFrozen: false, typeFrozen: false });
    const payload = buildEventCreatePayload(values, {
      startAt: parsed.startAt ?? '',
      endAt: parsed.endAt ?? '',
      opens: parsed.opens ?? 0,
      closes: parsed.closes ?? 0,
    });

    expect(payload.name).toBe('Salon Tech');
    expect(payload.location).toBeNull();
    expect(payload.description).toBeNull();
    expect(payload.checkInOpensOffsetMinutes).toBe(-120);
  });

  it('omits frozen scheduling and type fields from the update payload', () => {
    const values = validValues({ description: '  Mise à jour  ' });
    const payload = buildEventUpdatePayload(
      values,
      {},
      { schedulingFrozen: true, typeFrozen: true },
    );

    expect(payload).toEqual({
      name: 'Salon Tech',
      location: 'Paris',
      description: 'Mise à jour',
    });
  });

  it('maps backend field paths onto local form fields', () => {
    expect(
      mapEventFieldErrors({
        startAt: 'Date invalide',
        endAt: 'Fin invalide',
        checkInOpensOffsetMinutes: 'Fenêtre invalide',
        unknown: 'Ignoré',
      }),
    ).toEqual({
      startLocal: 'Date invalide',
      endLocal: 'Fin invalide',
      checkInOpensOffsetMinutes: 'Fenêtre invalide',
    });
  });

  it('freezes scheduling outside mutable statuses and type outside draft/published', () => {
    expect(statusFreezesScheduling('ONGOING')).toBe(true);
    expect(statusFreezesScheduling('PUBLISHED')).toBe(false);
    expect(statusFreezesType('DRAFT')).toBe(false);
    expect(statusFreezesType('PUBLISHED')).toBe(false);
    expect(statusFreezesType('COMPLETED')).toBe(true);
  });
});
