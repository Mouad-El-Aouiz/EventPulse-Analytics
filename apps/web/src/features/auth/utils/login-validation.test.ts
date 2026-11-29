import { describe, expect, it } from 'vitest';
import { toLoginCredentials, validateLoginForm } from './login-validation';

describe('login validation', () => {
  it('requires both fields', () => {
    expect(validateLoginForm({ email: '', password: '' })).toEqual({
      email: 'L’email est requis.',
      password: 'Le mot de passe est requis.',
    });
  });

  it('rejects malformed and oversized values', () => {
    expect(validateLoginForm({ email: 'not-an-email', password: 'secret' })).toEqual({
      email: 'Saisissez une adresse email valide.',
    });
    expect(
      validateLoginForm({ email: `${'a'.repeat(321)}@example.com`, password: 'x'.repeat(129) }),
    ).toEqual({
      email: 'L’email est trop long.',
      password: 'Le mot de passe est trop long.',
    });
  });

  it('normalizes the email before calling the backend', () => {
    expect(toLoginCredentials({ email: '  Alice@Example.COM ', password: 'secret' })).toEqual({
      email: 'alice@example.com',
      password: 'secret',
    });
  });
});
