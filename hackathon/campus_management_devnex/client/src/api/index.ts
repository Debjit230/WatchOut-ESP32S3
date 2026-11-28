import { mockApi } from './mock/mockApi';
import { resetDb } from './mock/db';
import type { ApiClient } from './types';

export const isMockMode = import.meta.env.VITE_USE_MOCK !== 'false';

if (!isMockMode) {
  throw new Error(
    'Real API is not connected yet. Set VITE_USE_MOCK=true in client/.env to use the mock API.'
  );
}

/**
 * Active API client used by all pages and hooks.
 * Swap mockApi for the real REST client here when connecting the Express backend.
 */
export const api: ApiClient = mockApi;

/**
 * Resets mock localStorage data back to the initial deterministic seed.
 */
export function resetDemoData(): void {
  if (isMockMode) {
    resetDb();
  }
}
