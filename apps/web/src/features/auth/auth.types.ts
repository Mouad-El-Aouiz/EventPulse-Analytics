export type AuthRole = 'OWNER' | 'ADMIN' | 'EVENT_MANAGER' | 'ANALYST' | 'VIEWER';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthOrganization {
  id: string;
  name: string;
  slug: string;
  role: AuthRole;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
  activeOrganization: AuthOrganization;
}

export interface MeResponse {
  user: AuthUser;
  activeOrganization: AuthOrganization;
  organizations: AuthOrganization[];
}

export interface LoginCredentials {
  email: string;
  password: string;
  organizationId?: string;
}
