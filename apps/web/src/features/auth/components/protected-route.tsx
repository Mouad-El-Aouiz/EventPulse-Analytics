import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';
import { DEFAULT_AUTH_DESTINATION } from '../utils/return-to';
import { SessionLoading } from './session-loading';
import { SessionUnavailable } from './session-unavailable';

export function ProtectedRoute() {
  const status = useSessionStore((state) => state.status);
  const location = useLocation();

  if (status === 'loading') {
    return <SessionLoading />;
  }

  if (status === 'error') {
    return <SessionUnavailable />;
  }

  if (status !== 'authenticated') {
    const currentPath = `${location.pathname}${location.search}${location.hash}`;
    const loginPath =
      currentPath === DEFAULT_AUTH_DESTINATION
        ? '/login'
        : `/login?returnTo=${encodeURIComponent(currentPath)}`;

    return <Navigate to={loginPath} replace />;
  }

  return <Outlet />;
}
