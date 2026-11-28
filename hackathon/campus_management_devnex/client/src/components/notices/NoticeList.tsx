import { useMemo, useState } from 'react';
import { Bell, CheckCheck, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { useDebounce } from '@/hooks/useDebounce';
import { useUnreadNotices } from '@/hooks/useUnreadNotices';
import { cn } from '@/lib/cn';
import type { Notice, NoticePriority } from '@/types';
import { NoticeCard } from './NoticeCard';

type PriorityFilter = 'ALL' | NoticePriority;

export interface NoticeListProps {
  notices: Notice[];
  userId?: number;
  emptyDescription?: string;
}

/**
 * Shared read-only notice board with debounced search, priority chips,
 * unread filter, pinned URGENT alerts, and mark-all-read support.
 */
export function NoticeList({
  notices,
  userId,
  emptyDescription = 'There are no active announcements right now.',
}: NoticeListProps) {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 250);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  // Hide scheduled and expired notices
  const activeNotices = useMemo(() => {
    const now = Date.now();
    return notices.filter((n) => {
      if (n.publishAt && new Date(n.publishAt).getTime() > now) return false;
      if (n.expiresAt && new Date(n.expiresAt).getTime() < now) return false;
      return true;
    });
  }, [notices]);

  const { unreadCount, isRead, markRead, markAllRead } = useUnreadNotices(
    activeNotices,
    userId
  );

  // Pin URGENT notices at the top, then newest first
  const filteredNotices = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();

    return activeNotices
      .filter((n) => {
        if (priorityFilter !== 'ALL' && n.priority !== priorityFilter) return false;
        if (unreadOnly && isRead(n.id)) return false;
        if (q) {
          const matchesTitle = n.title.toLowerCase().includes(q);
          const matchesBody = n.body.toLowerCase().includes(q);
          if (!matchesTitle && !matchesBody) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.priority === 'URGENT' && b.priority !== 'URGENT') return -1;
        if (b.priority === 'URGENT' && a.priority !== 'URGENT') return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [activeNotices, debouncedSearch, priorityFilter, unreadOnly, isRead]);

  const toggleNotice = (id: number) => {
    markRead(id);
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full lg:max-w-sm">
            <Input
              aria-label="Search notices"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search notices by title or content..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'NORMAL', 'IMPORTANT', 'URGENT'] as PriorityFilter[]).map((priority) => (
              <button
                key={priority}
                type="button"
                aria-pressed={priorityFilter === priority}
                onClick={() => setPriorityFilter(priority)}
                className={cn(
                  'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                  priorityFilter === priority
                    ? 'border-primary bg-primary/20 text-primary'
                    : 'border-white/10 bg-panel-light/50 text-muted hover:text-text'
                )}
              >
                {priority === 'ALL' ? 'All' : priority[0] + priority.slice(1).toLowerCase()}
              </button>
            ))}

            <button
              type="button"
              aria-pressed={unreadOnly}
              onClick={() => setUnreadOnly((prev) => !prev)}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                unreadOnly
                  ? 'border-primary bg-primary/20 text-primary'
                  : 'border-white/10 bg-panel-light/50 text-muted hover:text-text'
              )}
            >
              Unread only
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <Badge variant={unreadCount > 0 ? 'info' : 'success'}>
              {unreadCount} unread
            </Badge>
            <span>out of {activeNotices.length} active notices</span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={unreadCount === 0}
            onClick={markAllRead}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Mark all as read
          </Button>
        </div>
      </Card>

      {filteredNotices.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notices found"
          description={
            activeNotices.length === 0
              ? emptyDescription
              : 'No notices match your current search or priority filters.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredNotices.map((notice) => (
            <NoticeCard
              key={notice.id}
              notice={notice}
              isRead={isRead(notice.id)}
              expanded={Boolean(expandedIds[notice.id])}
              searchQuery={debouncedSearch}
              onToggle={toggleNotice}
            />
          ))}
        </div>
      )}
    </div>
  );
}
