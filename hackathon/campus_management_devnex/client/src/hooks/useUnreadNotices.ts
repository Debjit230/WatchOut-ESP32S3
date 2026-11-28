import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Notice } from '@/types';

const READ_EVENT = 'sms:notices-read-updated';

function getStorageKey(userId: number | undefined): string {
  return `sms_read_notices_${userId ?? 'guest'}`;
}

function loadReadIds(storageKey: string): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is number => typeof id === 'number');
  } catch {
    return [];
  }
}

export interface UseUnreadNoticesResult {
  unreadCount: number;
  isRead: (id: number) => boolean;
  markRead: (id: number) => void;
  markAllRead: () => void;
}

/**
 * Tracks read notice IDs per user in localStorage ("sms_read_notices_<userId>")
 * and syncs state across components (e.g. StudentNotices and Topbar).
 */
export function useUnreadNotices(
  notices: Notice[],
  userId?: number
): UseUnreadNoticesResult {
  const storageKey = getStorageKey(userId);
  const [readIds, setReadIds] = useState<number[]>(() => loadReadIds(storageKey));

  useEffect(() => {
    setReadIds(loadReadIds(storageKey));
  }, [storageKey]);

  useEffect(() => {
    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<string>;
      if (custom.detail === storageKey) {
        setReadIds(loadReadIds(storageKey));
      }
    };
    window.addEventListener(READ_EVENT, handleSync);
    return () => window.removeEventListener(READ_EVENT, handleSync);
  }, [storageKey]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const activeNotices = useMemo(() => {
    const now = Date.now();
    return notices.filter(
      (notice) => !notice.expiresAt || new Date(notice.expiresAt).getTime() >= now
    );
  }, [notices]);

  const unreadCount = useMemo(
    () => activeNotices.filter((notice) => !readSet.has(notice.id)).length,
    [activeNotices, readSet]
  );

  const isRead = useCallback((id: number) => readSet.has(id), [readSet]);

  const persistIds = useCallback(
    (nextIds: number[]) => {
      localStorage.setItem(storageKey, JSON.stringify(nextIds));
      setReadIds(nextIds);
      window.dispatchEvent(new CustomEvent<string>(READ_EVENT, { detail: storageKey }));
    },
    [storageKey]
  );

  const markRead = useCallback(
    (id: number) => {
      if (readSet.has(id)) return;
      persistIds([...readIds, id]);
    },
    [persistIds, readIds, readSet]
  );

  const markAllRead = useCallback(() => {
    const merged = Array.from(new Set([...readIds, ...activeNotices.map((n) => n.id)]));
    persistIds(merged);
  }, [activeNotices, persistIds, readIds]);

  return { unreadCount, isRead, markRead, markAllRead };
}
