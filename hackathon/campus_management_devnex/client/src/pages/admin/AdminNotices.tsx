import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Bell,
  Clock,
  Copy,
  Edit3,
  Megaphone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '@/api';
import { NoticeCard } from '@/components/notices/NoticeCard';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/SearchInput';
import { StatusBadge, type StatusKind } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/Tabs';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { useZodForm } from '@/hooks/useZodForm';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatRelativeTime } from '@/lib/utils';
import { noticeFormSchema, type NoticeFormValues } from '@/lib/validators';
import type { Notice, NoticeAudience, NoticePriority } from '@/types';

type NoticeStatusTab = 'ALL' | 'ACTIVE' | 'SCHEDULED' | 'EXPIRED';

const STATUS_TABS: Array<{ value: NoticeStatusTab; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'EXPIRED', label: 'Expired' },
];

const AUDIENCE_LABELS: Record<NoticeAudience, string> = {
  ALL: 'Everyone',
  STUDENTS: 'Students',
  FACULTY: 'Faculty',
};

const PRIORITY_BADGE_VARIANT: Record<NoticePriority, BadgeVariant> = {
  NORMAL: 'info',
  IMPORTANT: 'warning',
  URGENT: 'danger',
};

function getNoticeLifecycle(notice: Notice, nowMs: number): StatusKind {
  if (notice.publishAt && new Date(notice.publishAt).getTime() > nowMs) {
    return 'scheduled';
  }
  if (notice.expiresAt && new Date(notice.expiresAt).getTime() <= nowMs) {
    return 'expired';
  }
  return 'active';
}

function getExpirySummary(notice: Notice, nowMs: number): string {
  if (notice.publishAt && new Date(notice.publishAt).getTime() > nowMs) {
    return `Publishes ${formatDateTime(notice.publishAt)}`;
  }
  if (!notice.expiresAt) {
    return 'No expiry';
  }
  const expMs = new Date(notice.expiresAt).getTime();
  if (expMs <= nowMs) {
    return `Expired ${formatDate(notice.expiresAt)}`;
  }
  const diffHours = Math.ceil((expMs - nowMs) / (1000 * 60 * 60));
  if (diffHours < 24) {
    return `Expires in ${diffHours} hour${diffHours === 1 ? '' : 's'}`;
  }
  const diffDays = Math.ceil(diffHours / 24);
  return `Expires in ${diffDays} day${diffDays === 1 ? '' : 's'}`;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/**
 * Admin notice board composer & lifecycle manager featuring audience targeting,
 * priority levels, scheduling/expiry controls, live NoticeCard preview, and quick duplication.
 */
export function AdminNotices() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (() => {
    const raw = (searchParams.get('status') ?? 'all').toUpperCase();
    if (raw === 'ACTIVE' || raw === 'SCHEDULED' || raw === 'EXPIRED') return raw;
    return 'ALL';
  })() as NoticeStatusTab;

  const [statusTab, setStatusTab] = useState<NoticeStatusTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<'ALL_FILTER' | NoticeAudience>('ALL_FILTER');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | NoticePriority>('ALL');

  const [selectedNoticeId, setSelectedNoticeId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [publishLater, setPublishLater] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Notice | null>(null);

  const noticesQuery = useQuery({
    queryKey: ['admin', 'notices'],
    queryFn: () => api.listNotices(),
  });

  const studentsQuery = useQuery({
    queryKey: ['admin', 'students'],
    queryFn: () => api.listStudents(),
  });

  const facultyQuery = useQuery({
    queryKey: ['admin', 'faculty'],
    queryFn: () => api.listFaculty(),
  });

  const invalidateNoticeQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
    void queryClient.invalidateQueries({ queryKey: ['topbar-notices'] });
    void queryClient.invalidateQueries({ queryKey: ['student', 'notices'] });
    void queryClient.invalidateQueries({ queryKey: ['faculty', 'notices'] });
  };

  const emptyValues = useMemo<NoticeFormValues>(
    () => ({
      title: '',
      body: '',
      audience: 'ALL',
      priority: 'NORMAL',
      publishAt: '',
      expiresAt: '',
    }),
    []
  );

  const saveMutation = useMutation({
    mutationFn: async (values: NoticeFormValues) => {
      const payload = {
        title: values.title.trim(),
        body: values.body.trim(),
        audience: values.audience,
        priority: values.priority,
        publishAt:
          publishLater && values.publishAt
            ? new Date(values.publishAt).toISOString()
            : undefined,
        expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : undefined,
      };

      if (editingNotice) {
        return api.updateNotice(editingNotice.id, {
          ...payload,
          publishAt: payload.publishAt ?? '',
          expiresAt: payload.expiresAt ?? '',
        });
      }
      return api.createNotice(payload);
    },
    onSuccess: (saved) => {
      invalidateNoticeQueries();
      setSelectedNoticeId(saved.id);
      setDrawerOpen(false);
      setEditingNotice(null);
      setServerError(null);
      showToast({
        message: editingNotice ? 'Notice updated' : 'Notice published',
        variant: 'success',
      });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Unable to save notice';
      setServerError(msg);
      showToast({ message: msg, variant: 'danger' });
    },
  });

  const form = useZodForm<NoticeFormValues>({
    schema: noticeFormSchema,
    initialValues: emptyValues,
    onSubmit: async (values) => {
      setServerError(null);
      await saveMutation.mutateAsync(values);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteNotice(id),
    onSuccess: () => {
      invalidateNoticeQueries();
      if (deleteTarget?.id === selectedNoticeId) {
        setSelectedNoticeId(null);
      }
      setDeleteTarget(null);
      showToast({ message: 'Notice deleted', variant: 'success' });
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to delete notice',
        variant: 'danger',
      });
    },
  });

  const openComposeDrawer = () => {
    setEditingNotice(null);
    setPublishLater(false);
    setServerError(null);
    form.reset(emptyValues);
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openComposeDrawer();
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleStatusTabChange = (nextTab: NoticeStatusTab) => {
    setStatusTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === 'ALL') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', nextTab.toLowerCase());
    }
    setSearchParams(nextParams, { replace: true });
  };

  const openEditDrawer = (notice: Notice) => {
    setEditingNotice(notice);
    const hasFuturePublish =
      Boolean(notice.publishAt) && new Date(notice.publishAt!).getTime() > Date.now();
    setPublishLater(hasFuturePublish || Boolean(notice.publishAt));
    setServerError(null);
    form.reset({
      title: notice.title,
      body: notice.body,
      audience: notice.audience,
      priority: notice.priority,
      publishAt: toDatetimeLocalValue(notice.publishAt),
      expiresAt: toDatetimeLocalValue(notice.expiresAt),
    });
    setDrawerOpen(true);
  };

  const openDuplicateDrawer = (notice: Notice) => {
    setEditingNotice(null);
    setPublishLater(false);
    setServerError(null);
    form.reset({
      title: `${notice.title} (Copy)`.slice(0, 100),
      body: notice.body,
      audience: notice.audience,
      priority: notice.priority,
      publishAt: '',
      expiresAt: '',
    });
    setDrawerOpen(true);
  };

  const activeStudentsCount = useMemo(
    () => (studentsQuery.data ?? []).filter((s) => s.isActive !== false).length,
    [studentsQuery.data]
  );

  const activeFacultyCount = useMemo(
    () => (facultyQuery.data ?? []).filter((f) => f.isActive !== false).length,
    [facultyQuery.data]
  );

  const recipientCounts: Record<NoticeAudience, number> = {
    ALL: activeStudentsCount + activeFacultyCount + 1,
    STUDENTS: activeStudentsCount,
    FACULTY: activeFacultyCount,
  };

  const nowMs = Date.now();

  const filteredNotices = useMemo(() => {
    const list = noticesQuery.data ?? [];
    const q = searchQuery.trim().toLowerCase();

    return list.filter((notice) => {
      const lifecycle = getNoticeLifecycle(notice, nowMs);
      if (statusTab === 'ACTIVE' && lifecycle !== 'active') return false;
      if (statusTab === 'SCHEDULED' && lifecycle !== 'scheduled') return false;
      if (statusTab === 'EXPIRED' && lifecycle !== 'expired') return false;

      if (audienceFilter !== 'ALL_FILTER' && notice.audience !== audienceFilter) return false;
      if (priorityFilter !== 'ALL' && notice.priority !== priorityFilter) return false;

      if (q) {
        const hay = `${notice.title} ${notice.body} ${notice.postedByName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [noticesQuery.data, nowMs, statusTab, audienceFilter, priorityFilter, searchQuery]);

  const previewNotice = useMemo<Notice>(() => {
    if (drawerOpen) {
      return {
        id: editingNotice?.id ?? 0,
        title: form.values.title.trim() || 'Untitled Campus Notice',
        body:
          form.values.body.trim() ||
          'Start typing your notice body to see how it renders for students and faculty.',
        audience: form.values.audience,
        priority: form.values.priority,
        postedByName: session?.user.name ?? 'Admin Office',
        createdAt: editingNotice?.createdAt ?? new Date().toISOString(),
        publishAt:
          publishLater && form.values.publishAt
            ? new Date(form.values.publishAt).toISOString()
            : undefined,
        expiresAt: form.values.expiresAt
          ? new Date(form.values.expiresAt).toISOString()
          : undefined,
      };
    }

    const found =
      (noticesQuery.data ?? []).find((n) => n.id === selectedNoticeId) ??
      filteredNotices[0] ??
      noticesQuery.data?.[0];

    return (
      found ?? {
        id: 0,
        title: 'No notices yet',
        body: 'Create a campus notice to preview it here in real time.',
        audience: 'ALL',
        priority: 'NORMAL',
        postedByName: session?.user.name ?? 'Admin Office',
        createdAt: new Date().toISOString(),
      }
    );
  }, [
    drawerOpen,
    editingNotice,
    form.values,
    publishLater,
    session,
    noticesQuery.data,
    selectedNoticeId,
    filteredNotices,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Notice Board Manager</h1>
          <p className="mt-1 text-sm text-muted">
            Publish announcements, schedule future broadcasts, and preview live cards for students and faculty.
          </p>
        </div>

        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openComposeDrawer}>
          New notice
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 2/3 Notice List */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs
                options={STATUS_TABS}
                value={statusTab}
                onChange={handleStatusTabChange}
                ariaLabel="Filter notices by status"
              />
              <div className="w-full sm:w-64">
                <SearchInput
                  value={searchQuery}
                  onDebouncedChange={setSearchQuery}
                  placeholder="Search notices..."
                  ariaLabel="Search notices"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-muted">
                  Audience:
                </span>
                {(
                  [
                    { value: 'ALL_FILTER', label: 'All' },
                    { value: 'ALL', label: 'Everyone' },
                    { value: 'STUDENTS', label: 'Students' },
                    { value: 'FACULTY', label: 'Faculty' },
                  ] as const
                ).map((chip) => {
                  const active = audienceFilter === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => setAudienceFilter(chip.value)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary/60 bg-primary/15 text-primary'
                          : 'border-white/10 bg-white/5 text-muted hover:text-text'
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-muted">
                  Priority:
                </span>
                {(['ALL', 'NORMAL', 'IMPORTANT', 'URGENT'] as const).map((chip) => {
                  const active = priorityFilter === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setPriorityFilter(chip)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary/60 bg-primary/15 text-primary'
                          : 'border-white/10 bg-white/5 text-muted hover:text-text'
                      )}
                    >
                      {chip === 'ALL' ? 'All' : chip.charAt(0) + chip.slice(1).toLowerCase()}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {noticesQuery.isLoading ? (
            <Card className="p-8 text-center text-sm text-muted">Loading notices...</Card>
          ) : filteredNotices.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<Megaphone className="h-6 w-6" />}
                title="No notices match these filters"
                description="Try switching tabs or publish a new notice for campus."
                action={
                  <Button size="sm" onClick={openComposeDrawer}>
                    New notice
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredNotices.map((notice) => {
                const lifecycle = getNoticeLifecycle(notice, nowMs);
                const selected = previewNotice.id === notice.id && !drawerOpen;

                return (
                  <Card
                    key={notice.id}
                    onClick={() => setSelectedNoticeId(notice.id)}
                    className={cn(
                      'cursor-pointer p-4 transition-all hover:border-primary/40',
                      selected && 'border-primary/60 shadow-glow-cyan'
                    )}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={PRIORITY_BADGE_VARIANT[notice.priority]}>
                            {notice.priority === 'URGENT' && (
                              <span
                                className="h-1.5 w-1.5 animate-ping rounded-full bg-danger"
                                aria-hidden="true"
                              />
                            )}
                            {notice.priority}
                          </Badge>
                          <Badge variant="default">{AUDIENCE_LABELS[notice.audience]}</Badge>
                          <StatusBadge status={lifecycle} />
                        </div>

                        <h3 className="text-base font-semibold text-text">{notice.title}</h3>
                        <p className="line-clamp-2 text-xs leading-relaxed text-muted">
                          {notice.body}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted">
                          <span>Posted by {notice.postedByName}</span>
                          <span>·</span>
                          <span>{formatRelativeTime(notice.createdAt)}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-primary/90">
                            <Clock className="h-3 w-3" />
                            {getExpirySummary(notice, nowMs)}
                          </span>
                        </div>
                      </div>

                      <div
                        className="flex shrink-0 items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditDrawer(notice)}
                          aria-label={`Edit ${notice.title}`}
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openDuplicateDrawer(notice)}
                          aria-label={`Duplicate ${notice.title}`}
                          title="Duplicate"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(notice)}
                          aria-label={`Delete ${notice.title}`}
                          title="Delete"
                          className="text-danger hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 1/3 Sticky Live Preview */}
        <div className="lg:col-span-4">
          <div className="sticky top-6 space-y-3">
            <Card className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-semibold text-text">Live preview</h2>
                </div>
                <Badge variant={drawerOpen ? 'info' : 'default'}>
                  {drawerOpen ? 'Draft' : 'Selected'}
                </Badge>
              </div>
              <p className="mb-4 text-xs text-muted">
                {drawerOpen
                  ? 'Updates live as you compose your notice.'
                  : 'Click any notice on the left or open "New notice" to preview live rendering.'}
              </p>

              <NoticeCard
                notice={previewNotice}
                isRead={false}
                expanded
                searchQuery=""
                onToggle={() => {}}
              />
            </Card>
          </div>
        </div>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingNotice(null);
        }}
        dirty={form.dirty}
        title={editingNotice ? 'Edit Notice' : 'Compose Notice'}
        description="Target an audience, set urgency, and optionally schedule or auto-expire."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setDrawerOpen(false);
                setEditingNotice(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="notice-drawer-form"
              loading={saveMutation.isPending}
            >
              {editingNotice ? 'Save changes' : publishLater ? 'Schedule notice' : 'Publish notice'}
            </Button>
          </div>
        }
      >
        <form id="notice-drawer-form" onSubmit={form.handleSubmit} className="space-y-5">
          {serverError && (
            <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
              {serverError}
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-text">
                Title <span className="text-danger">*</span>
              </span>
              <span className="text-[11px] tabular-nums text-muted">
                {form.values.title.length}/100
              </span>
            </div>
            <Input
              maxLength={100}
              value={form.values.title}
              onChange={(e) => form.setValue('title', e.target.value)}
              onBlur={() => form.handleBlur('title')}
              placeholder="e.g. End-Semester Practical Schedule Released"
              error={form.errors.title}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-text">
                Body <span className="text-danger">*</span>
              </span>
              <span className="text-[11px] tabular-nums text-muted">
                {form.values.body.length}/1000
              </span>
            </div>
            <Textarea
              rows={4}
              maxLength={1000}
              value={form.values.body}
              onChange={(e) => form.setValue('body', e.target.value)}
              onBlur={() => form.handleBlur('body')}
              placeholder="Write the full announcement details..."
              error={form.errors.body}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-text">Audience</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(['ALL', 'STUDENTS', 'FACULTY'] as const).map((aud) => {
                const selected = form.values.audience === aud;
                return (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => form.setValue('audience', aud)}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-all',
                      selected
                        ? 'border-primary bg-primary/15 shadow-glow-cyan'
                        : 'border-white/10 bg-panel-light/50 hover:border-white/25'
                    )}
                  >
                    <p className="text-xs font-semibold text-text">{AUDIENCE_LABELS[aud]}</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted">
                      <Users className="h-3 w-3" />
                      ~{recipientCounts[aud]} people
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-primary">
              Recipients: ~{recipientCounts[form.values.audience]} active accounts
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-text">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {(['NORMAL', 'IMPORTANT', 'URGENT'] as const).map((prio) => {
                const selected = form.values.priority === prio;
                return (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => form.setValue('priority', prio)}
                    className={cn(
                      'rounded-xl border py-2 text-xs font-semibold transition-all',
                      selected && prio === 'URGENT'
                        ? 'border-danger bg-danger/20 text-danger'
                        : selected && prio === 'IMPORTANT'
                          ? 'border-warning bg-warning/20 text-warning'
                          : selected
                            ? 'border-primary bg-primary/20 text-primary'
                            : 'border-white/10 bg-panel-light/50 text-muted hover:text-text'
                    )}
                  >
                    {prio}
                  </button>
                );
              })}
            </div>
            {form.values.priority === 'URGENT' && (
              <p className="rounded-lg border border-danger/30 bg-danger/10 p-2 text-[11px] text-danger">
                URGENT notices appear with a pulsing indicator and pin prominently for recipients.
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-white/10 bg-background/40 p-3.5">
            <Checkbox
              label="Publish later (schedule for future date/time)"
              checked={publishLater}
              onChange={(e) => {
                const checked = e.target.checked;
                setPublishLater(checked);
                if (!checked) {
                  form.setValue('publishAt', '');
                }
              }}
            />

            {publishLater && (
              <FormField label="Publish date & time" error={form.errors.publishAt}>
                <Input
                  type="datetime-local"
                  value={form.values.publishAt ?? ''}
                  onChange={(e) => form.setValue('publishAt', e.target.value)}
                  onBlur={() => form.handleBlur('publishAt')}
                />
              </FormField>
            )}

            <FormField
              label="Expires at (optional)"
              error={form.errors.expiresAt}
              hint="Expired notices stay archived here for admins but hide from student and faculty boards."
            >
              <div className="flex items-center gap-2">
                <Input
                  type="datetime-local"
                  value={form.values.expiresAt ?? ''}
                  onChange={(e) => form.setValue('expiresAt', e.target.value)}
                  onBlur={() => form.handleBlur('expiresAt')}
                />
                {form.values.expiresAt && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => form.setValue('expiresAt', '')}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </FormField>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Instant Card Preview
            </p>
            <NoticeCard
              notice={previewNotice}
              isRead={false}
              expanded
              searchQuery=""
              onToggle={() => {}}
            />
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete notice?"
        message={`Permanently delete "${deleteTarget?.title ?? ''}" from the notice board?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default AdminNotices;
