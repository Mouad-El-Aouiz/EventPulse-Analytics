import { create } from 'zustand';
import type { AuthOrganization, AuthUser, MeResponse } from '@/features/auth/auth.types';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

export interface SessionState {
  status: SessionStatus;
  user: AuthUser | null;
  activeOrganization: AuthOrganization | null;
  organizations: AuthOrganization[];
  error: string | null;
  markLoading: () => void;
  markAuthenticated: (session: MeResponse) => void;
  markUnauthenticated: () => void;
  markError: (message: string) => void;
}

const EMPTY_SESSION: Pick<SessionState, 'user' | 'activeOrganization' | 'organizations' | 'error'> =
  {
    user: null,
    activeOrganization: null,
    organizations: [],
    error: null,
  };

export const useSessionStore = create<SessionState>()((set) => ({
  status: 'loading',
  ...EMPTY_SESSION,
  markLoading: () => {
    set({ status: 'loading', ...EMPTY_SESSION });
  },
  markAuthenticated: (session) => {
    set({
      status: 'authenticated',
      user: session.user,
      activeOrganization: session.activeOrganization,
      organizations: session.organizations,
      error: null,
    });
  },
  markUnauthenticated: () => {
    set({ status: 'unauthenticated', ...EMPTY_SESSION });
  },
  markError: (message) => {
    set({ status: 'error', ...EMPTY_SESSION, error: message });
  },
}));
