import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { AuthOrganization, LoginCredentials } from '../auth.types';
import { sessionManager } from '../session/session-manager';
import { getLoginErrorMessage, getLoginOrganizations } from '../utils/auth-errors';
import {
  toLoginCredentials,
  validateLoginForm,
  type LoginFieldErrors,
  type LoginFormValues,
} from '../utils/login-validation';

interface LoginFormProps {
  onSuccess: () => void;
  login?: (credentials: LoginCredentials) => Promise<void>;
}

const EMPTY_VALUES: LoginFormValues = {
  email: '',
  password: '',
};

export function LoginForm({ onSuccess, login = sessionManager.login }: LoginFormProps) {
  const [values, setValues] = useState<LoginFormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<LoginFieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof LoginFormValues, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [organizations, setOrganizations] = useState<AuthOrganization[] | null>(null);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState('');
  const [organizationError, setOrganizationError] = useState<string | null>(null);

  function updateField(field: keyof LoginFormValues, value: string): void {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setFormError(null);

    if (organizations !== null) {
      setOrganizations(null);
      setSelectedOrganizationId('');
      setOrganizationError(null);
    }

    if (touched[field] === true) {
      const nextErrors = validateLoginForm(nextValues);
      setErrors((current) => ({ ...current, [field]: nextErrors[field] }));
    }
  }

  function handleBlur(field: keyof LoginFormValues): void {
    setTouched((current) => ({ ...current, [field]: true }));
    const nextErrors = validateLoginForm(values);
    setErrors((current) => ({ ...current, [field]: nextErrors[field] }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const validationErrors = validateLoginForm(values);
    setErrors(validationErrors);
    setTouched({ email: true, password: true });

    if (validationErrors.email !== undefined) {
      emailRef.current?.focus();
      return;
    }

    if (validationErrors.password !== undefined) {
      passwordRef.current?.focus();
      return;
    }

    if (organizations !== null && selectedOrganizationId.length === 0) {
      setOrganizationError('Sélectionnez une organisation pour continuer.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setOrganizationError(null);

    try {
      const credentials: LoginCredentials = {
        ...toLoginCredentials(values),
        ...(organizations === null ? {} : { organizationId: selectedOrganizationId }),
      };

      await login(credentials);
      onSuccess();
    } catch (error) {
      const availableOrganizations = getLoginOrganizations(error);

      if (availableOrganizations !== null) {
        setOrganizations(availableOrganizations);
        setSelectedOrganizationId('');
        setOrganizationError(null);
        setFormError(null);
      } else {
        setFormError(getLoginErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
      {formError === null ? null : (
        <div
          className="flex gap-3 rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
          role="alert"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>{formError}</p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-foreground" htmlFor="login-email">
          Email
        </label>
        <input
          ref={emailRef}
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={320}
          required
          value={values.email}
          aria-invalid={errors.email !== undefined}
          aria-describedby={errors.email === undefined ? undefined : 'login-email-error'}
          className={`h-10 w-full rounded-md border bg-card px-3 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground ${
            errors.email === undefined ? 'border-input' : 'border-danger'
          }`}
          placeholder="vous@organisation.fr"
          onBlur={() => {
            handleBlur('email');
          }}
          onChange={(event) => {
            updateField('email', event.target.value);
          }}
        />
        {errors.email === undefined ? null : (
          <p id="login-email-error" className="text-xs text-danger">
            {errors.email}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-foreground" htmlFor="login-password">
          Mot de passe
        </label>
        <input
          ref={passwordRef}
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          required
          value={values.password}
          aria-invalid={errors.password !== undefined}
          aria-describedby={errors.password === undefined ? undefined : 'login-password-error'}
          className={`h-10 w-full rounded-md border bg-card px-3 text-sm text-foreground shadow-sm transition-colors ${
            errors.password === undefined ? 'border-input' : 'border-danger'
          }`}
          onBlur={() => {
            handleBlur('password');
          }}
          onChange={(event) => {
            updateField('password', event.target.value);
          }}
        />
        {errors.password === undefined ? null : (
          <p id="login-password-error" className="text-xs text-danger">
            {errors.password}
          </p>
        )}
      </div>
      {organizations === null ? null : (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-foreground" htmlFor="login-organization">
              Organisation
            </label>

            <p className="text-xs text-muted-foreground">
              Votre compte est associé à plusieurs organisations. Choisissez celle que vous
              souhaitez utiliser.
            </p>
          </div>

          <select
            id="login-organization"
            name="organizationId"
            required
            value={selectedOrganizationId}
            aria-invalid={organizationError !== null}
            aria-describedby={organizationError === null ? undefined : 'login-organization-error'}
            className={`h-10 w-full rounded-md border bg-card px-3 text-sm text-foreground shadow-sm ${
              organizationError === null ? 'border-input' : 'border-danger'
            }`}
            onChange={(event) => {
              setSelectedOrganizationId(event.target.value);
              setOrganizationError(null);
            }}
          >
            <option value="">Sélectionnez une organisation</option>

            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name} ({organization.slug})
              </option>
            ))}
          </select>

          {organizationError === null ? null : (
            <p id="login-organization-error" className="text-xs text-danger">
              {organizationError}
            </p>
          )}

          <button
            type="button"
            className="self-start text-xs font-medium text-primary hover:underline"
            onClick={() => {
              setOrganizations(null);
              setSelectedOrganizationId('');
              setOrganizationError(null);
              setFormError(null);
              setValues(EMPTY_VALUES);
              setErrors({});
              setTouched({});
              emailRef.current?.focus();
            }}
          >
            Utiliser un autre compte
          </button>
        </div>
      )}
      <div className="-mt-2 flex justify-end">
        <Link to="/reset-password" className="text-sm font-medium text-primary hover:underline">
          Mot de passe oublié ?
        </Link>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <LogIn aria-hidden="true" className="size-4" />
        )}
        {submitting ? 'Connexion…' : organizations === null ? 'Se connecter' : 'Continuer'}
      </button>
    </form>
  );
}
