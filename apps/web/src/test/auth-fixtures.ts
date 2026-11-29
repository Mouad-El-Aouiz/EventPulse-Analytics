import type {
  AuthOrganization,
  AuthResponse,
  AuthUser,
  MeResponse,
} from '@/features/auth/auth.types';

export const AUTH_USER: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'alice@example.com',
  displayName: 'Alice Martin',
};

export const ORGANIZATION_ALPHA: AuthOrganization = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Alpha Events',
  slug: 'alpha-events',
  role: 'OWNER',
};

export const ORGANIZATION_BETA: AuthOrganization = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Beta Conférences',
  slug: 'beta-conferences',
  role: 'ANALYST',
};

export const ME_RESPONSE: MeResponse = {
  user: AUTH_USER,
  activeOrganization: ORGANIZATION_ALPHA,
  organizations: [ORGANIZATION_ALPHA, ORGANIZATION_BETA],
};

export const LOGIN_RESPONSE: AuthResponse = {
  accessToken: 'access-token-alpha',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: AUTH_USER,
  activeOrganization: ORGANIZATION_ALPHA,
};

export const SWITCH_RESPONSE: AuthResponse = {
  accessToken: 'access-token-beta',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: AUTH_USER,
  activeOrganization: { ...ORGANIZATION_BETA, role: 'ADMIN' },
};
