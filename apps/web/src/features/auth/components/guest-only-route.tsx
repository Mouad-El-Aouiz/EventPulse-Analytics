import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';
import { getSafeReturnTo } from '../utils/return-to';
import { SessionLoading } from './session-loading';

export function GuestOnlyRoute() {
  const status = useSessionStore((state) => state.status);
  const location = useLocation();
  const returnTo = getSafeReturnTo(new URLSearchParams(location.search).get('returnTo'));

  if (status === 'loading') {
    return <SessionLoading message="Restauration de votre session…" />;
  }

  if (status === 'authenticated') {
    return <Navigate to={returnTo} replace />;
  }

  return <Outlet />;
}
