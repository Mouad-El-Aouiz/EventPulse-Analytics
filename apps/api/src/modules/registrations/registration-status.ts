import type { RegistrationStatus } from '@prisma/client';

export const ALLOWED_REGISTRATION_TRANSITIONS: Record<RegistrationStatus, RegistrationStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'WAITLISTED'],
  WAITLISTED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED'],
  CANCELLED: [],
};

export function canTransitionRegistrationStatus(
  from: RegistrationStatus,
  to: RegistrationStatus,
): boolean {
  return ALLOWED_REGISTRATION_TRANSITIONS[from].includes(to);
}
