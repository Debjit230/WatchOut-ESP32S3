import { useEffect, useRef, type RefObject } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { cn } from '@/lib/cn';
import type { Role } from '@/types';
import { navConfig } from './navConfig';

export interface SidebarProps {
  role: Role;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement>;
}

/**
 * Glassmorphism navigation sidebar:
 * - Collapsible on desktop
 * - Accessible slide-in drawer on mobile (closes on route change, Esc, or backdrop click;
 *   locks body scroll while open and restores focus to the hamburger button on close)
 */
export function Sidebar({
  role,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  returnFocusRef,
}: SidebarProps) {
  const location = useLocation();
  const navItems = navConfig[role];

  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const prevPathnameRef = useRef(location.pathname);
  const wasOpenRef = useRef(false);

  // Close mobile drawer automatically on any route change
  useEffect(() => {
    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname;
      if (mobileOpen) {
        onCloseMobile();
      }
    }
  }, [location.pathname, mobileOpen, onCloseMobile]);

  // Lock body scroll, handle Escape/Tab focus trapping, and manage open/close focus
  useEffect(() => {
    if (!mobileOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        returnFocusRef?.current?.focus();
      }
      return;
    }

    wasOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into the drawer on open
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseMobile();
        return;
      }

      if (event.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, onCloseMobile, returnFocusRef]);

  const renderContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Logo showWordmark={!collapsed || isMobileDrawer} size="sm" />

        {isMobileDrawer ? (
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-text"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1.5 text-muted transition hover:bg-white/10 hover:text-text lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation links */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              onClick={isMobileDrawer ? onCloseMobile : undefined}
              className={({ isActive }) =>
                cn(
                  'group flex min-h-11 items-center gap-3 rounded-xl border-l-2 px-3 py-2.5 text-sm font-medium transition-all duration-200 lg:min-h-0',
                  isActive
                    ? 'border-primary bg-primary/15 text-primary shadow-[0_0_18px_rgba(79,195,242,0.2)]'
                    : 'border-transparent text-muted hover:bg-white/5 hover:text-text',
                  collapsed && !isMobileDrawer && 'justify-center px-2'
                )
              }
              title={collapsed && !isMobileDrawer ? item.label : undefined}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {(!collapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer note */}
      {(!collapsed || isMobileDrawer) && (
        <div className="border-t border-white/10 px-4 py-3 text-xs text-muted">
          Rosogolla Runtime &bull; DEV&lt;/&gt;NEXUS
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop fixed/collapsible sidebar */}
      <aside
        className={cn(
          'glass no-print hidden h-screen shrink-0 transition-all duration-300 lg:sticky lg:top-0 lg:block',
          collapsed ? 'w-20' : 'w-64'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile slide-in drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            tabIndex={-1}
            className="glass relative z-10 h-full w-64 max-w-[85vw] shadow-2xl focus:outline-none"
          >
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
