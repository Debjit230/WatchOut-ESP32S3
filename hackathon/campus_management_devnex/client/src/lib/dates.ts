/**
 * Date utility helpers for attendance tracking (YYYY-MM-DD local calendar dates).
 */

/**
 * Formats a Date object as local YYYY-MM-DD.
 */
function toLocalDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local date in YYYY-MM-DD format.
 */
export function todayStr(): string {
  return toLocalDateStr(new Date());
}

/**
 * Returns true if the given YYYY-MM-DD date falls on Saturday or Sunday.
 */
export function isWeekend(dateStr: string): boolean {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return false;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Shifts a YYYY-MM-DD date string by `deltaDays` (positive or negative).
 */
export function addDays(dateStr: string, deltaDays: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateStr(date);
}

/**
 * Returns the last `n` weekday dates (Mon-Fri) ending on or before today.
 */
export function lastNWeekdays(n: number): string[] {
  const result: string[] = [];
  const cursor = new Date();

  while (result.length < n) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      result.push(toLocalDateStr(cursor));
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  return result.reverse();
}
