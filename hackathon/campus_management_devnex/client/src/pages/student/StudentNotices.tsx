<<<<<<< HEAD
import { Fragment, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Bell, CheckCheck, ChevronDown, Search } from 'lucide-react';
=======
import { useQuery } from '@tanstack/react-query';
>>>>>>> f9d5dec0a14b0af8284675b92e4863fddd8b547d
import { api } from '@/api';
import { NoticeList } from '@/components/notices/NoticeList';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
<<<<<<< HEAD
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { useUnreadNotices } from '@/hooks/useUnreadNotices';
import { cn } from '@/lib/cn';
import { formatDateTime, formatRelativeTime } from '@/lib/utils';
import type { NoticePriority } from '@/types';
import { getErrorMessage } from '@/utils/getErrorMessage';

type PriorityFilter = 'ALL' | NoticePriority;

function getPriorityVariant(priority: NoticePriority): BadgeVariant {
  if (priority === 'URGENT') return 'danger';
  if (priority === 'IMPORTANT') return 'warning';
  return 'default';
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Highlights case-insensitive search matches safely without innerHTML.
 */
function HighlightedText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={index}
            className="rounded bg-primary/30 px-0.5 text-text"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        )
      )}
    </>
  );
}
=======
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthContext';
>>>>>>> f9d5dec0a14b0af8284675b92e4863fddd8b547d

function NoticesSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

/**
 * Student notice board backed by shared NoticeList.
 */
export function StudentNotices() {
  const { user, session } = useAuth();
  const studentId = session?.profileId ?? 0;

  const noticesQuery = useQuery({
    queryKey: ['student', 'notices', studentId],
    queryFn: () => api.getNotices('STUDENTS'),
    enabled: studentId > 0,
    placeholderData: keepPreviousData,
  });

  if (noticesQuery.isLoading) {
    return <NoticesSkeleton />;
  }

  if (noticesQuery.isError) {
    return (
      <ErrorState
        title="Unable to load notices"
        message={getErrorMessage(noticesQuery.error)}
        onRetry={() => noticesQuery.refetch()}
      />
    );
  }

  return (
<<<<<<< HEAD
    <div className="space-y-6">
      {/* Toolbar */}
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

          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto snap-x snap-mandatory pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(['ALL', 'NORMAL', 'IMPORTANT', 'URGENT'] as PriorityFilter[]).map((priority) => (
              <button
                key={priority}
                type="button"
                aria-pressed={priorityFilter === priority}
                onClick={() => setPriorityFilter(priority)}
                className={cn(
                  'min-h-11 shrink-0 snap-start whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:min-h-0',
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
                'min-h-11 shrink-0 snap-start whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition sm:min-h-0',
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

      {/* Notice List */}
      {filteredNotices.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notices found"
          description={
            activeNotices.length === 0
              ? 'There are no active announcements for students right now.'
              : 'No notices match your current search or priority filters.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredNotices.map((notice) => {
            const read = isRead(notice.id);
            const expanded = Boolean(expandedIds[notice.id]);

            return (
              <Card
                key={notice.id}
                className={cn(
                  'p-0 overflow-hidden',
                  notice.priority === 'URGENT' && 'border-danger/40'
                )}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleNotice(notice.id)}
                  className="w-full p-5 text-left transition hover:bg-white/[0.03] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      {!read && (
                        <span
                          aria-label="Unread notice"
                          className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary shadow-[0_0_8px_#4fc3f2]"
                        />
                      )}
                      <Badge variant={getPriorityVariant(notice.priority)}>
                        {notice.priority === 'URGENT' && (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" />
                        )}
                        <span>{notice.priority}</span>
                      </Badge>
                      <Badge variant="default">{notice.audience}</Badge>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span title={formatDateTime(notice.createdAt)}>
                        {formatRelativeTime(notice.createdAt)}
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 transition-transform duration-200',
                          expanded && 'rotate-180'
                        )}
                      />
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-text">
                    <HighlightedText text={notice.title} query={debouncedSearch} />
                  </h3>

                  <p
                    className={cn(
                      'mt-1.5 text-sm leading-relaxed text-muted',
                      !expanded && 'line-clamp-2'
                    )}
                  >
                    <HighlightedText text={notice.body} query={debouncedSearch} />
                  </p>

                  {expanded && (
                    <p className="mt-3 border-t border-white/10 pt-2.5 text-xs text-muted">
                      Posted by <strong className="text-text">{notice.postedByName}</strong> on{' '}
                      {formatDateTime(notice.createdAt)}
                    </p>
                  )}
                </button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
=======
    <NoticeList
      notices={noticesQuery.data ?? []}
      userId={user?.id}
      emptyDescription="There are no active announcements for students right now."
    />
>>>>>>> f9d5dec0a14b0af8284675b92e4863fddd8b547d
  );
}

export default StudentNotices;
