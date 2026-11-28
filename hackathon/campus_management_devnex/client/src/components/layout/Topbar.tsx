import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, LogOut, Menu, RotateCcw } from 'lucide-react';
import { api, isMockMode, resetDemoData } from '@/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import { useUnreadNotices } from '@/hooks/useUnreadNotices';
import { getInitials } from '@/lib/utils';
import type { NoticeAudience, Role } from '@/types';
import { getPageTitle } from './navConfig';

export interface TopbarProps {
  onOpenMobileMenu: () => void;
  menuButtonRef?: RefObject<HTMLButtonElement>;
}

function getNoticeAudienceForRole(role: Role): NoticeAudience | undefined {
  if (role === 'STUDENT') return 'STUDENTS';
  if (role === 'FACULTY') return 'FACULTY';
  return undefined;
}

function getNoticePathForRole(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/notices';
    case 'FACULTY':
      return '/faculty/notices';
    case 'STUDENT':
      return '/student/notices';
  }
}

function getRoleBadgeVariant(role: Role): BadgeVariant {
  switch (role) {
    case 'ADMIN':
      return 'warning';
    case 'FACULTY':
      return 'info';
    case 'STUDENT':
      return 'success';
  }
}

/**
 * Top bar showing current page title, notice bell badge, and user menu.
 */
export function Topbar({ onOpenMobileMenu, menuButtonRef }: TopbarProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const audience = user ? getNoticeAudienceForRole(user.role) : undefined;

  const { data: notices = [], isError: noticesError } = useQuery({
    queryKey: ['topbar-notices', user?.role],
    queryFn: () => (user?.role === 'ADMIN' ? api.listNotices() : api.getNotices(audience)),
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
  });

  const activeNotices = useMemo(() => {
    const now = Date.now();
    return notices.filter((n) => {
      if (n.publishAt && new Date(n.publishAt).getTime() > now) return false;
      if (n.expiresAt && new Date(n.expiresAt).getTime() < now) return false;
      return true;
    });
  }, [notices]);

  const adminLast7DaysCount = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return activeNotices.filter(
      (n) => new Date(n.createdAt).getTime() >= sevenDaysAgo
    ).length;
  }, [activeNotices]);

  const { unreadCount } = useUnreadNotices(activeNotices, user?.id);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!user) return null;

  const pageTitle = getPageTitle(user.role, location.pathname);
  const noticesPath = getNoticePathForRole(user.role);
  const bellCount = user.role === 'ADMIN' ? adminLast7DaysCount : unreadCount;

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const handleResetDemo = () => {
    resetDemoData();
    window.location.reload();
  };

  return (
    <header className="glass no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-2 text-muted hover:bg-white/10 hover:text-text lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-lg font-semibold text-text sm:text-xl">{pageTitle}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Notifications bell link */}
        <Link
          to={noticesPath}
          aria-label={
<<<<<<< HEAD
            noticesError
              ? 'View notices (could not refresh count)'
              : `View notices (${bellCount} unread)`
          }
          className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/10 bg-panel-light/60 p-2 text-muted transition hover:border-primary/40 hover:text-primary sm:min-h-0 sm:min-w-0"
=======
            user.role === 'ADMIN'
              ? `View notices (${bellCount} posted in last 7 days)`
              : `View notices (${bellCount} unread)`
          }
          className="relative rounded-xl border border-white/10 bg-panel-light/60 p-2 text-muted transition hover:border-primary/40 hover:text-primary"
>>>>>>> f9d5dec0a14b0af8284675b92e4863fddd8b547d
        >
          <Bell className="h-5 w-5" />
          {bellCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-background">
              {bellCount}
            </span>
          )}
        </Link>

        {/* User menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`Account menu for ${user.name}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-panel-light/60 px-2 py-1.5 text-left transition hover:border-primary/40 sm:min-h-0 sm:gap-2.5 sm:px-2.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent text-xs font-bold text-text">
              {getInitials(user.name)}
            </div>
            <div className="hidden min-w-0 sm:block">
              <p className="max-w-[150px] truncate text-xs font-semibold text-text">
                {user.name}
              </p>
              <p className="text-[11px] text-muted">{user.role}</p>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="glass absolute right-0 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl p-3 shadow-2xl"
            >
              <div className="border-b border-white/10 pb-3">
                <p className="truncate text-sm font-semibold text-text">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
                <div className="mt-2">
                  <Badge variant={getRoleBadgeVariant(user.role)}>{user.role}</Badge>
                </div>
              </div>

              <div className="mt-2 space-y-1">
                {isMockMode && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleResetDemo}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-muted transition hover:bg-white/5 hover:text-primary sm:min-h-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset demo data</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-danger transition hover:bg-danger/10 sm:min-h-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
