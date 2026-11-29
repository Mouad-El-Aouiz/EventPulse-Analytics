import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { PanelSkeleton } from '@/components/feedback/states';
import { AppHeader } from './app-header';
import { MobileSidebar, Sidebar } from './sidebar';
import { ToastViewport } from '@/components/ui/toast-viewport';

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md"
      >
        Aller au contenu principal
      </a>

      <Sidebar />
      <MobileSidebar open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      <div className="lg:pl-72">
        <AppHeader onOpenMenu={() => setMobileMenuOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-[1440px] px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <Suspense
            fallback={
              <div className="rounded-xl border border-border bg-card p-5" role="status">
                <PanelSkeleton label="Chargement de la page" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <ToastViewport />
    </div>
  );
}
