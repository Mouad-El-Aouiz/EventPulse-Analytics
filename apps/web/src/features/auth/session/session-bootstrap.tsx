import { useEffect, type ReactNode } from 'react';
import { subscribeToSessionExpired } from '@/lib/api/session-events';
import { sessionManager } from './session-manager';

interface SessionBootstrapProps {
  children: ReactNode;
}

export function SessionBootstrap({ children }: SessionBootstrapProps) {
  useEffect(() => {
    const unsubscribe = subscribeToSessionExpired(() => {
      sessionManager.handleSessionExpired();
    });

    void sessionManager.initialize();

    return unsubscribe;
  }, []);

  return <>{children}</>;
}
