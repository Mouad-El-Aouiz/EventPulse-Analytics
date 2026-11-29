import type { LoginCredentials } from '../auth.types';

export interface LoginFormValues {
  email: string;
  password: string;
}

export type LoginFieldErrors = Partial<Record<keyof LoginFormValues, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 320;
const MAX_PASSWORD_LENGTH = 128;

export function validateLoginForm(values: LoginFormValues): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const email = values.email.trim();

  if (email.length === 0) {
    errors.email = 'L’email est requis.';
  } else if (email.length > MAX_EMAIL_LENGTH) {
    errors.email = 'L’email est trop long.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Saisissez une adresse email valide.';
  }

  if (values.password.length === 0) {
    errors.password = 'Le mot de passe est requis.';
  } else if (values.password.length > MAX_PASSWORD_LENGTH) {
    errors.password = 'Le mot de passe est trop long.';
  }

  return errors;
}

export function toLoginCredentials(values: LoginFormValues): LoginCredentials {
  return {
    email: values.email.trim().toLowerCase(),
    password: values.password,
  };
}
