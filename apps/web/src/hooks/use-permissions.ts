import { useMemo } from 'react';
import { can, type Capability } from '@/config/permissions';
import { useSessionStore } from '@/stores/session.store';

export function usePermissions() {
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);

  return useMemo(
    () => ({
      role,
      can: (capability: Capability) => can(role, capability),
    }),
    [role],
  );
}
