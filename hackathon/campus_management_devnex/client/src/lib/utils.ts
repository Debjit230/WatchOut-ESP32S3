export interface GradeResult {
  letter: 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'F';
  gradePoint: number;
}

/**
 * Computes attendance percentage rounded to 1 decimal place.
 * LATE counts as attended along with PRESENT.
 */
export function calcAttendancePercentage(
  present: number,
  late: number,
  total: number
): number {
  if (total <= 0) return 0;
  return Math.round(((present + late) / total) * 1000) / 10;
}

/**
 * Returns a time-of-day greeting string ("Good morning", "Good afternoon", "Good evening").
 */
export function getGreetingByTime(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Formats a YYYY-MM-DD or ISO date string into a readable date (e.g. "26 Nov 2026").
 */
export function formatDate(dateInput: string): string {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return dateInput;
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats an ISO timestamp into a readable date + time string.
 */
export function formatDateTime(isoInput: string): string {
  const date = new Date(isoInput);
  if (Number.isNaN(date.getTime())) {
    return isoInput;
  }
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Formats an ISO timestamp into a friendly relative string (e.g. "2 days ago", "Just now").
 */
export function formatRelativeTime(isoInput: string, now: Date = new Date()): string {
  const date = new Date(isoInput);
  if (Number.isNaN(date.getTime())) {
    return isoInput;
  }

  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} min${diffMinutes === 1 ? '' : 's'} ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;

  return formatDate(isoInput);
}

/**
 * Extracts up to two uppercase initials from a full name.
 */
export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => !part.endsWith('.'));
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Returns a semantic Tailwind text color class for an attendance percentage.
 */
export function getAttendanceColor(percentage: number): string {
  if (percentage < 70) return 'text-danger';
  if (percentage < 85) return 'text-warning';
  return 'text-success';
}

/**
 * Converts a percentage score (0-100) into an academic letter grade and 10-point grade point.
 */
export function calculateGrade(percentage: number): GradeResult {
  if (percentage >= 90) return { letter: 'O', gradePoint: 10 };
  if (percentage >= 80) return { letter: 'A+', gradePoint: 9 };
  if (percentage >= 70) return { letter: 'A', gradePoint: 8 };
  if (percentage >= 60) return { letter: 'B+', gradePoint: 7 };
  if (percentage >= 50) return { letter: 'B', gradePoint: 6 };
  if (percentage >= 40) return { letter: 'C', gradePoint: 5 };
  return { letter: 'F', gradePoint: 0 };
}
