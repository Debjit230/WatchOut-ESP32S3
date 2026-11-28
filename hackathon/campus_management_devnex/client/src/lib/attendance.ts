/**
 * Attendance target helpers.
 * Note: `attended` should be `present + late` because LATE counts as attended.
 */

/**
 * Returns the smallest non-negative integer `n` such that
 * (attended + n) / (total + n) >= target / 100.
 */
export function classesNeededForTarget(
  attended: number,
  total: number,
  target = 75
): number {
  if (total <= 0) return 0;
  const ratio = target / 100;
  if (attended / total >= ratio) return 0;
  if (ratio >= 1) return attended >= total ? 0 : Infinity;

  let n = Math.max(0, Math.ceil((ratio * total - attended) / (1 - ratio) - 1e-9));
  while ((attended + n) / (total + n) < ratio - 1e-12) {
    n += 1;
  }
  return n;
}

/**
 * Returns the largest non-negative integer `m` such that
 * attended / (total + m) >= target / 100.
 */
export function classesCanMiss(
  attended: number,
  total: number,
  target = 75
): number {
  if (total <= 0 || target <= 0) return 0;
  const ratio = target / 100;
  if (attended / total < ratio) return 0;

  let m = Math.max(0, Math.floor((attended - ratio * total) / ratio + 1e-9));
  while (m > 0 && attended / (total + m) < ratio - 1e-12) {
    m -= 1;
  }
  return m;
}
