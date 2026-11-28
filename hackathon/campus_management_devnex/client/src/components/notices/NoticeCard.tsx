import { Fragment } from 'react';
import { ChevronDown } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { formatDateTime, formatRelativeTime } from '@/lib/utils';
import type { Notice, NoticePriority } from '@/types';

export interface NoticeCardProps {
  notice: Notice;
  isRead: boolean;
  expanded: boolean;
  searchQuery: string;
  onToggle: (id: number) => void;
}

function getPriorityVariant(priority: NoticePriority): BadgeVariant {
  if (priority === 'URGENT') return 'danger';
  if (priority === 'IMPORTANT') return 'warning';
  return 'default';
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark key={index} className="rounded bg-primary/30 px-0.5 text-text">
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        )
      )}
    </>
  );
}

/**
 * Expandable notice card with priority badge, unread indicator, search highlight,
 * and relative timestamp.
 */
export function NoticeCard({
  notice,
  isRead,
  expanded,
  searchQuery,
  onToggle,
}: NoticeCardProps) {
  return (
    <Card
      className={cn(
        'p-0 overflow-hidden',
        notice.priority === 'URGENT' && 'border-danger/40'
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => onToggle(notice.id)}
        className="w-full p-5 text-left transition hover:bg-white/[0.03] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary/50"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {!isRead && (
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
          <HighlightedText text={notice.title} query={searchQuery} />
        </h3>

        <p
          className={cn(
            'mt-1.5 text-sm leading-relaxed text-muted',
            !expanded && 'line-clamp-2'
          )}
        >
          <HighlightedText text={notice.body} query={searchQuery} />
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
}
