import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { SessionBootstrap } from '@/features/auth/session/session-bootstrap';
import { queryClient } from '@/lib/api/query-client';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionBootstrap>{children}</SessionBootstrap>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
