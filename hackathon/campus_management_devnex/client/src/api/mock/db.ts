import { createSeedDatabase, type MockDatabase } from './seedData';

const STORAGE_KEY_V2 = 'sms_mock_db_v2';
const STORAGE_KEY_V1 = 'sms_mock_db_v1';

function normalizeDb(raw: Partial<MockDatabase>): MockDatabase | null {
  if (!raw.users || !raw.courses || !raw.students) return null;
  return {
    ...(raw as MockDatabase),
    auditLogs: (raw.auditLogs ?? []).map((entry) => ({
      ...entry,
      entityId: entry.entityId,
    })),
    attendanceMeta: raw.attendanceMeta ?? {},
    marksMeta: raw.marksMeta ?? {},
  };
}

/**
 * Loads the mock database from localStorage ("sms_mock_db_v2"),
 * migrating v1 snapshots automatically or seeding on first run.
 */
export function getDb(): MockDatabase {
  const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
  if (rawV2) {
    try {
      const normalized = normalizeDb(JSON.parse(rawV2) as Partial<MockDatabase>);
      if (normalized) return normalized;
    } catch {
      // Fall through to re-seed if corrupted
    }
  }

  const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
  if (rawV1) {
    try {
      const migrated = normalizeDb(JSON.parse(rawV1) as Partial<MockDatabase>);
      if (migrated) {
        saveDb(migrated);
        return migrated;
      }
    } catch {
      // Fall through to re-seed
    }
  }

  const seeded = createSeedDatabase();
  saveDb(seeded);
  return seeded;
}

/**
 * Persists the current mock database state to localStorage.
 */
export function saveDb(db: MockDatabase): void {
  localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(db));
}

/**
 * Resets the mock database back to the deterministic initial seed state
 * and removes any legacy v1 key.
 */
export function resetDb(): MockDatabase {
  localStorage.removeItem(STORAGE_KEY_V1);
  const seeded = createSeedDatabase();
  saveDb(seeded);
  return seeded;
}
