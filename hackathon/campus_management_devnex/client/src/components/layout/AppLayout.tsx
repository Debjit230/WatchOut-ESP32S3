import { lazy, Suspense, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { PageTransition } from './PageTransition';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

// Lazy-load 3D background so app shell and dashboard content paint first
const HeroScene = lazy(() => import('@/components/three/HeroScene'));

/**
 * Shared authenticated application shell:
 * - Skip-to-content link for keyboard users
 * - Lazy-loaded low-opacity 3D HeroScene behind the UI
 * - Collapsible glass Sidebar and accessible mobile drawer
 * - Topbar with notifications & user menu
 * - Framer Motion PageTransition around the outlet
 */
export function AppLayout() {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  if (!user) return null;

  return (
    <div className="relative flex min-h-screen overflow-x-hidden bg-background/60 text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:border focus:border-primary focus:bg-panel focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-glow-cyan"
      >
        Skip to content
      </a>

      <Suspense fallback={null}>
        <HeroScene className="opacity-30 no-print" />
      </Suspense>

      <Sidebar
        role={user.role}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        returnFocusRef={menuButtonRef}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          menuButtonRef={menuButtonRef}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 p-4 focus:outline-none sm:p-6 lg:p-8"
        >
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
