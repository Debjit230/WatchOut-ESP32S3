import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileEdit, PlusCircle, Trash2 } from 'lucide-react';
import { api } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTime, formatRelativeTime } from '@/lib/utils';

export interface AuditLogModalProps {
  open: boolean;
  onClose: () => void;
}

const ENTITY_OPTIONS = [
  { value: 'ALL', label: 'All entities' },
  { value: 'Student', label: 'Student' },
  { value: 'Faculty', label: 'Faculty' },
  { value: 'Course', label: 'Course' },
  { value: 'Enrollment', label: 'Enrollment' },
  { value: 'Notice', label: 'Notice' },
  { value: 'User', label: 'User' },
  { value: 'Attendance', label: 'Attendance' },
  { value: 'Mark', label: 'Mark' },
];

const PAGE_SIZE = 10;

function ActionIcon({ action }: { action: 'CREATE' | 'UPDATE' | 'DELETE' }) {
  if (action === 'CREATE') return <PlusCircle className="h-4 w-4 text-success" />;
  if (action === 'DELETE') return <Trash2 className="h-4 w-4 text-danger" />;
  return <FileEdit className="h-4 w-4 text-primary" />;
}

/**
 * Lazy-loaded modal displaying the filterable, paginated system audit log.
 */
export function AuditLogModal({ open, onClose }: AuditLogModalProps) {
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const auditQuery = useQuery({
    queryKey: ['admin', 'audit', entityFilter],
    queryFn: () => api.listAuditLog({ entity: entityFilter }),
    enabled: open,
  });

  const entries = auditQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return entries.slice(start, start + PAGE_SIZE);
  }, [entries, safePage]);

  return (
    <Modal open={open} onClose={onClose} title="Full Audit Log" className="max-w-3xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-52">
            <Select
              label="Filter by entity"
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              options={ENTITY_OPTIONS}
            />
          </div>
          <span className="text-xs text-muted">{entries.length} entries</span>
        </div>

        {auditQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : auditQuery.isError ? (
          <div className="py-6 text-center">
            <p className="text-sm text-danger">Failed to load audit log</p>
            <Button
              variant="primary"
              size="sm"
              className="mt-3"
              onClick={() => auditQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : pageItems.length === 0 ? (
          <EmptyState
            icon={<FileEdit className="h-5 w-5" />}
            title="No audit entries"
            description="Administrative and academic actions will be logged here."
          />
        ) : (
          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {pageItems.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-panel-light/50 p-3 text-xs"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 shrink-0">
                    <ActionIcon action={entry.action} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-text">
                      <span className="text-primary">{entry.userName}</span> &mdash;{' '}
                      {entry.details}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge variant="default">{entry.entity}</Badge>
                      <Badge
                        variant={
                          entry.action === 'CREATE'
                            ? 'success'
                            : entry.action === 'DELETE'
                              ? 'danger'
                              : 'info'
                        }
                      >
                        {entry.action}
                      </Badge>
                    </div>
                  </div>
                </div>
                <span
                  className="shrink-0 text-[11px] text-muted"
                  title={formatDateTime(entry.createdAt)}
                >
                  {formatRelativeTime(entry.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-muted">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default AuditLogModal;
