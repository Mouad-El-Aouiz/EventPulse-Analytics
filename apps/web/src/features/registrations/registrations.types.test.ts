import { describe, expect, it } from 'vitest';
import {
  ALLOWED_REGISTRATION_TRANSITIONS,
  canTransitionRegistrationStatus,
} from './registrations.types';

describe('registration status transitions', () => {
  it('mirrors the backend transition matrix', () => {
    expect(ALLOWED_REGISTRATION_TRANSITIONS).toEqual({
      PENDING: ['CONFIRMED', 'CANCELLED', 'WAITLISTED'],
      WAITLISTED: ['CONFIRMED', 'CANCELLED'],
      CONFIRMED: ['CANCELLED'],
      CANCELLED: [],
    });
  });

  it('allows only the declared transitions', () => {
    expect(canTransitionRegistrationStatus('PENDING', 'CONFIRMED')).toBe(true);
    expect(canTransitionRegistrationStatus('WAITLISTED', 'CONFIRMED')).toBe(true);
    expect(canTransitionRegistrationStatus('CONFIRMED', 'CANCELLED')).toBe(true);
    expect(canTransitionRegistrationStatus('CONFIRMED', 'WAITLISTED')).toBe(false);
    expect(canTransitionRegistrationStatus('CANCELLED', 'CONFIRMED')).toBe(false);
    expect(canTransitionRegistrationStatus('CANCELLED', 'CANCELLED')).toBe(false);
  });
});
