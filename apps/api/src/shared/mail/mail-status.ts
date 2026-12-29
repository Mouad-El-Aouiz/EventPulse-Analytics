import { env } from '../../config/env.js';

export const MAIL_PROVIDER_NONE = 'none';
export const MAIL_PROVIDER_RESEND = 'resend';

export const PASSWORD_RESET_EMAIL_DISABLED_REASON =
  'no_provider_configured';

export interface PasswordResetEmailStatus {
  provider: typeof MAIL_PROVIDER_NONE | typeof MAIL_PROVIDER_RESEND;
  deliveryEnabled: boolean;
  reason: typeof PASSWORD_RESET_EMAIL_DISABLED_REASON | null;
  intentionalNoOpInDevelopment: boolean;
}

export function getPasswordResetEmailStatus(): PasswordResetEmailStatus {
  const resendConfigured = Boolean(
    env.RESEND_API_KEY &&
    env.MAIL_FROM &&
    env.WEB_APP_URL,
  );

  return {
    provider: resendConfigured
      ? MAIL_PROVIDER_RESEND
      : MAIL_PROVIDER_NONE,
    deliveryEnabled: resendConfigured,
    reason: resendConfigured
      ? null
      : PASSWORD_RESET_EMAIL_DISABLED_REASON,
    intentionalNoOpInDevelopment:
      !resendConfigured && env.NODE_ENV !== 'production',
  };
}