import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  ClipboardEdit,
  GraduationCap,
  LayoutDashboard,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/types';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  end?: boolean;
}

export const navConfig: Record<Role, NavItem[]> = {
  STUDENT: [
    { label: 'Dashboard', path: '/student', icon: LayoutDashboard, end: true },
    { label: 'Attendance', path: '/student/attendance', icon: CalendarCheck },
    { label: 'Results', path: '/student/results', icon: Award },
    { label: 'Notices', path: '/student/notices', icon: Bell },
  ],
  FACULTY: [
    { label: 'Dashboard', path: '/faculty', icon: LayoutDashboard, end: true },
    { label: 'My Courses', path: '/faculty/courses', icon: BookOpen },
    { label: 'Attendance', path: '/faculty/attendance', icon: CalendarCheck },
    { label: 'Marks', path: '/faculty/marks', icon: ClipboardEdit },
    { label: 'Notices', path: '/faculty/notices', icon: Bell },
  ],
  ADMIN: [
    { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Students', path: '/admin/students', icon: GraduationCap },
    { label: 'Faculty', path: '/admin/faculty', icon: Users },
    { label: 'Courses', path: '/admin/courses', icon: BookOpen },
    { label: 'Notices', path: '/admin/notices', icon: Bell },
  ],
};

/**
 * Resolves a human-readable page title from the current route pathname and role.
 */
export function getPageTitle(role: Role, pathname: string): string {
  const items = navConfig[role];
  const exact = items.find((item) => item.path === pathname);
  if (exact) return exact.label;

  const prefixMatch = items
    .filter((item) => !item.end && pathname.startsWith(item.path))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return prefixMatch?.label ?? 'Dashboard';
}
