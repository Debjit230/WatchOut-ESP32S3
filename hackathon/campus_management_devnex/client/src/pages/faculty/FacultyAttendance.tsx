import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  CheckCircle2,
  Download,
  History,
  Keyboard,
  RotateCcw,
  Save,
  Search,
} from 'lucide-react';
import { api } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { useSelectedCourse } from '@/hooks/useSelectedCourse';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { isWeekend, todayStr } from '@/lib/dates';
import { formatDate, formatDateTime, getAttendanceColor } from '@/lib/utils';
import type { AttendanceStatus } from '@/types';

type PendingSwitch =
  | { type: 'course'; courseId: number }
  | { type: 'date'; date: string }
  | null;

function AttendancePageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-96 lg:col-span-2" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}

/**
 * Interactive faculty attendance marking page with keyboard shortcuts,
 * bulk actions, dirty tracking, recent session history, and CSV exports.
 */
export function FacultyAttendance() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const facultyId = session?.profileId ?? 0;

  const [selectedDate, setSelectedDate] = useState<string>(() => todayStr());
  const [draftStatuses, setDraftStatuses] = useState<Record<number, AttendanceStatus | null>>(
    {}
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [unmarkedOnly, setUnmarkedOnly] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [markAllAbsentOpen, setMarkAllAbsentOpen] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<PendingSwitch>(null);
  const [justSaved, setJustSaved] = useState(false);

  const loadedKeyRef = useRef<string>('');
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);

  const coursesQuery = useQuery({
    queryKey: ['faculty', 'courses', facultyId],
    queryFn: () => api.getFacultyCourses(facultyId),
    enabled: facultyId > 0,
  });

  const courses = coursesQuery.data ?? [];
  const { selectedCourseId, selectedCourse, setSelectedCourseId } = useSelectedCourse(courses);

  const overviewQuery = useQuery({
    queryKey: ['course', 'overview', selectedCourseId],
    queryFn: () => api.getCourseOverview(selectedCourseId),
    enabled: selectedCourseId > 0,
  });

  const attendanceQuery = useQuery({
    queryKey: ['course', 'attendance', selectedCourseId, selectedDate],
    queryFn: () => api.getCourseAttendance(selectedCourseId, selectedDate),
    enabled: selectedCourseId > 0 && Boolean(selectedDate),
  });

  const historyQuery = useQuery({
    queryKey: ['course', 'attendance-history', selectedCourseId],
    queryFn: () => api.getCourseAttendanceHistory(selectedCourseId),
    enabled: selectedCourseId > 0,
  });

  const metaQuery = useQuery({
    queryKey: ['course', 'attendance-meta', selectedCourseId, selectedDate],
    queryFn: () => api.getCourseAttendanceMeta(selectedCourseId, selectedDate),
    enabled: selectedCourseId > 0 && Boolean(selectedDate),
  });

  const roster = overviewQuery.data ?? [];
  const savedRecords = attendanceQuery.data ?? [];
  const weekendBlocked = isWeekend(selectedDate);

  // Baseline map derived from savedRecords for the current course + date
  const baselineStatuses = useMemo(() => {
    const map: Record<number, AttendanceStatus | null> = {};
    for (const item of roster) {
      const existing = savedRecords.find((r) => r.studentId === item.student.id);
      map[item.student.id] = existing ? existing.status : null;
    }
    return map;
  }, [roster, savedRecords]);

  // Initialize local draft ONLY when course/date changes and queries finish
  useEffect(() => {
    if (
      selectedCourseId <= 0 ||
      !overviewQuery.isSuccess ||
      !attendanceQuery.isSuccess
    ) {
      return;
    }
    const key = `${selectedCourseId}:${selectedDate}`;
    if (loadedKeyRef.current !== key) {
      loadedKeyRef.current = key;
      setDraftStatuses(baselineStatuses);
      setFocusedIndex(0);
    }
  }, [
    selectedCourseId,
    selectedDate,
    overviewQuery.isSuccess,
    attendanceQuery.isSuccess,
    baselineStatuses,
  ]);

  const isDirty = useMemo(() => {
    if (roster.length === 0) return false;
    return roster.some(
      (item) =>
        (draftStatuses[item.student.id] ?? null) !==
        (baselineStatuses[item.student.id] ?? null)
    );
  }, [roster, draftStatuses, baselineStatuses]);

  useUnsavedChanges(isDirty);

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let unmarked = 0;

    for (const item of roster) {
      const status = draftStatuses[item.student.id] ?? null;
      if (status === 'PRESENT') present += 1;
      else if (status === 'LATE') late += 1;
      else if (status === 'ABSENT') absent += 1;
      else unmarked += 1;
    }

    return { present, late, absent, unmarked };
  }, [roster, draftStatuses]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((item) => {
      if (unmarkedOnly && (draftStatuses[item.student.id] ?? null) !== null) {
        return false;
      }
      if (q) {
        return (
          item.student.name.toLowerCase().includes(q) ||
          item.student.rollNo.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roster, searchQuery, unmarkedOnly, draftStatuses]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const entries = roster.map((item) => ({
        studentId: item.student.id,
        status: draftStatuses[item.student.id] as AttendanceStatus,
      }));
      return api.saveCourseAttendance(selectedCourseId, selectedDate, entries);
    },
    onSuccess: async () => {
      loadedKeyRef.current = `${selectedCourseId}:${selectedDate}`;
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1800);

      showToast({
        message: `Attendance saved for ${selectedCourse?.code ?? 'course'} on ${formatDate(
          selectedDate
        )}`,
        variant: 'success',
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['faculty'] }),
        queryClient.invalidateQueries({ queryKey: ['course'] }),
        queryClient.invalidateQueries({ queryKey: ['student'] }),
      ]);
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to save attendance',
        variant: 'danger',
      });
    },
  });

  const setStudentStatus = useCallback(
    (studentId: number, status: AttendanceStatus) => {
      if (weekendBlocked) return;
      setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
    },
    [weekendBlocked]
  );

  const handleBulkStatus = (status: AttendanceStatus) => {
    if (weekendBlocked) return;
    const next: Record<number, AttendanceStatus | null> = {};
    for (const item of roster) {
      next[item.student.id] = status;
    }
    setDraftStatuses(next);
  };

  const handleResetChanges = () => {
    setDraftStatuses(baselineStatuses);
  };

  const applyPendingSwitch = (target: PendingSwitch) => {
    if (!target) return;
    loadedKeyRef.current = '';
    if (target.type === 'course') {
      setSelectedCourseId(target.courseId);
    } else {
      setSelectedDate(target.date);
    }
    setPendingSwitch(null);
  };

  const requestCourseSwitch = (courseId: number) => {
    if (courseId === selectedCourseId) return;
    if (isDirty) {
      setPendingSwitch({ type: 'course', courseId });
      return;
    }
    loadedKeyRef.current = '';
    setSelectedCourseId(courseId);
  };

  const requestDateSwitch = (date: string) => {
    if (date === selectedDate) return;
    if (isDirty) {
      setPendingSwitch({ type: 'date', date });
      return;
    }
    loadedKeyRef.current = '';
    setSelectedDate(date);
  };

  const handleRowKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    index: number,
    studentId: number
  ) => {
    const key = event.key.toLowerCase();
    if (key === 'p') {
      event.preventDefault();
      setStudentStatus(studentId, 'PRESENT');
    } else if (key === 'a') {
      event.preventDefault();
      setStudentStatus(studentId, 'ABSENT');
    } else if (key === 'l') {
      event.preventDefault();
      setStudentStatus(studentId, 'LATE');
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = Math.min(filteredRoster.length - 1, index + 1);
      setFocusedIndex(next);
      rowRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = Math.max(0, index - 1);
      setFocusedIndex(prev);
      rowRefs.current[prev]?.focus();
    }
  };

  const handleDownloadRosterCsv = () => {
    if (!selectedCourse) return;
    const rows = roster.map((item) => ({
      Date: selectedDate,
      Course: selectedCourse.code,
      'Roll No': item.student.rollNo,
      Name: item.student.name,
      Status: draftStatuses[item.student.id] ?? 'UNMARKED',
      'Attendance So Far %': item.attendancePercentage,
    }));
    downloadCsv(`${selectedCourse.code}-${selectedDate}-attendance.csv`, rows);
  };

  const handleDownloadHistoryCsv = () => {
    if (!selectedCourse) return;
    const rows = (historyQuery.data ?? []).map((item) => ({
      Date: item.date,
      Course: selectedCourse.code,
      Present: item.present,
      Late: item.late,
      Absent: item.absent,
      Total: item.total,
    }));
    downloadCsv(`${selectedCourse.code}-attendance-history.csv`, rows);
  };

  if (coursesQuery.isLoading) {
    return <AttendancePageSkeleton />;
  }

  if (coursesQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load courses</p>
        <p className="mt-1 text-sm text-muted">
          {coursesQuery.error instanceof Error
            ? coursesQuery.error.message
            : 'Please try again.'}
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" onClick={() => coursesQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-6 w-6" />}
        title="No courses assigned"
        description="You need at least one assigned course before taking attendance."
      />
    );
  }

  const isEditingSaved = savedRecords.length > 0;
  const canSave = !weekendBlocked && counts.unmarked === 0 && roster.length > 0;

  return (
    <div className="space-y-6 pb-20 lg:pb-6">
      {/* Top controls */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <Select
              label="Course"
              value={String(selectedCourseId)}
              onChange={(e) => requestCourseSwitch(Number(e.target.value))}
              options={courses.map((c) => ({
                value: String(c.id),
                label: `${c.code} — ${c.name}`,
              }))}
            />

            <DatePicker value={selectedDate} onChange={requestDateSwitch} max={todayStr()} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">Present: {counts.present}</Badge>
            <Badge variant="warning">Late: {counts.late}</Badge>
            <Badge variant="danger">Absent: {counts.absent}</Badge>
            <Badge variant="default">Unmarked: {counts.unmarked}</Badge>
          </div>
        </div>

        {/* Saved status & last updated metadata */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {isEditingSaved ? (
              <Badge variant="info">Editing saved record</Badge>
            ) : (
              <Badge variant="default">New session</Badge>
            )}
            {metaQuery.data && (
              <span className="text-muted">
                Last saved by <strong className="text-text">{metaQuery.data.lastUpdatedBy}</strong>{' '}
                on {formatDateTime(metaQuery.data.lastUpdatedAt)}
              </span>
            )}
          </div>

          <div className="relative">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShortcutsOpen((prev) => !prev)}
              leftIcon={<Keyboard className="h-3.5 w-3.5" />}
            >
              Keyboard shortcuts
            </Button>

            {shortcutsOpen && (
              <div className="glass absolute right-0 z-20 mt-2 w-64 rounded-xl p-3 text-xs shadow-2xl">
                <p className="font-semibold text-text">Focused row shortcuts</p>
                <ul className="mt-2 space-y-1 text-muted">
                  <li>
                    <kbd className="rounded bg-panel-light px-1.5 py-0.5 text-primary">P</kbd> Mark
                    Present
                  </li>
                  <li>
                    <kbd className="rounded bg-panel-light px-1.5 py-0.5 text-warning">L</kbd> Mark
                    Late
                  </li>
                  <li>
                    <kbd className="rounded bg-panel-light px-1.5 py-0.5 text-danger">A</kbd> Mark
                    Absent
                  </li>
                  <li>
                    <kbd className="rounded bg-panel-light px-1.5 py-0.5 text-text">↑ / ↓</kbd> Move
                    between rows
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Weekend warning */}
      {weekendBlocked && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-primary"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>No classes on weekends. Choose a weekday to mark or edit attendance.</span>
        </div>
      )}

      {/* Unsaved changes banner */}
      {isDirty && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/45 bg-warning/15 px-4 py-3 text-xs font-medium text-warning"
        >
          <span>You have unsaved changes for {formatDate(selectedDate)}.</span>
          <Button variant="ghost" size="sm" onClick={handleResetChanges}>
            Discard changes
          </Button>
        </div>
      )}

      {/* Main grid: Roster (2/3) + Recent sessions (1/3) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Student roster"
          subtitle={`${roster.length} enrolled students`}
          className="lg:col-span-2"
          action={
            <Button
              variant="secondary"
              size="sm"
              disabled={roster.length === 0}
              onClick={handleDownloadRosterCsv}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Download CSV
            </Button>
          }
        >
          {/* Search + Bulk actions */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="min-w-[200px] flex-1">
                <Input
                  aria-label="Filter roster"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search roll no or name..."
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>
              <button
                type="button"
                aria-pressed={unmarkedOnly}
                onClick={() => setUnmarkedOnly((prev) => !prev)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-xs font-semibold transition',
                  unmarkedOnly
                    ? 'border-primary bg-primary/20 text-primary'
                    : 'border-white/10 bg-panel-light/50 text-muted hover:text-text'
                )}
              >
                Unmarked only
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={weekendBlocked || roster.length === 0}
                onClick={() => handleBulkStatus('PRESENT')}
              >
                Mark all present
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={weekendBlocked || roster.length === 0}
                onClick={() => setMarkAllAbsentOpen(true)}
              >
                Mark all absent
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!isDirty}
                onClick={handleResetChanges}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Reset
              </Button>
            </div>
          </div>

          {overviewQuery.isLoading || attendanceQuery.isLoading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : overviewQuery.isError || attendanceQuery.isError ? (
            <div className="py-6 text-center">
              <p className="text-sm text-danger">
                {overviewQuery.error instanceof Error
                  ? overviewQuery.error.message
                  : attendanceQuery.error instanceof Error
                    ? attendanceQuery.error.message
                    : 'Failed to load roster'}
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  overviewQuery.refetch();
                  attendanceQuery.refetch();
                }}
              >
                Try again
              </Button>
            </div>
          ) : filteredRoster.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" />}
              title="No matching students"
              description="No students match your current search or unmarked filter."
            />
          ) : (
            <div className="space-y-2">
              {filteredRoster.map((item, idx) => {
                const status = draftStatuses[item.student.id] ?? null;
                const isLow = item.attendancePercentage < 75;

                return (
                  <div
                    key={item.student.id}
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    tabIndex={0}
                    onFocus={() => setFocusedIndex(idx)}
                    onKeyDown={(e) => handleRowKeyDown(e, idx, item.student.id)}
                    className={cn(
                      'flex flex-col gap-3 rounded-xl border border-white/10 bg-panel-light/45 p-3.5 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 sm:flex-row sm:items-center sm:justify-between',
                      focusedIndex === idx && 'border-primary/40'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {item.student.rollNo}
                        </span>
                        <span className="truncate text-sm font-semibold text-text">
                          {item.student.name}
                        </span>
                      </div>

                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        {isLow && <span className="h-2 w-2 rounded-full bg-danger" />}
                        <span>
                          Attendance so far:{' '}
                          <strong className={getAttendanceColor(item.attendancePercentage)}>
                            {item.attendancePercentage}%
                          </strong>
                        </span>
                      </p>
                    </div>

                    <StatusToggle
                      value={status}
                      disabled={weekendBlocked}
                      studentName={item.student.name}
                      onChange={(nextStatus) => setStudentStatus(item.student.id, nextStatus)}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Desktop save bar */}
          <div className="mt-6 hidden items-center justify-between border-t border-white/10 pt-4 lg:flex">
            <div aria-live="polite" className="text-xs text-muted">
              {weekendBlocked ? (
                <span>Saving disabled on weekends</span>
              ) : counts.unmarked > 0 ? (
                <span className="text-warning">
                  Mark all students to save ({counts.unmarked} left)
                </span>
              ) : (
                <span className="text-success">All {roster.length} students marked</span>
              )}
            </div>

            <Button
              variant="primary"
              disabled={!canSave}
              loading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              leftIcon={
                justSaved ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <Save className="h-4 w-4" />
                )
              }
            >
              {justSaved ? 'Saved!' : 'Save Attendance'}
            </Button>
          </div>
        </Card>

        {/* Recent sessions history */}
        <Card
          title="Recent sessions"
          subtitle="Last 30 recorded dates"
          action={
            <Button
              variant="ghost"
              size="sm"
              disabled={(historyQuery.data ?? []).length === 0}
              onClick={handleDownloadHistoryCsv}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              History CSV
            </Button>
          }
        >
          {historyQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (historyQuery.data ?? []).length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="No sessions yet"
              description="Saved attendance sessions will appear here."
            />
          ) : (
            <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {(historyQuery.data ?? []).map((item) => {
                const total = Math.max(1, item.total);
                const pPct = (item.present / total) * 100;
                const lPct = (item.late / total) * 100;
                const aPct = (item.absent / total) * 100;

                return (
                  <div
                    key={item.date}
                    className={cn(
                      'rounded-xl border border-white/10 bg-panel-light/45 p-3',
                      item.date === selectedDate && 'border-primary/50'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-text">
                          {formatDate(item.date)}
                        </p>
                        <p className="text-[11px] text-muted">
                          P: {item.present} &bull; L: {item.late} &bull; A: {item.absent}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => requestDateSwitch(item.date)}
                      >
                        Edit
                      </Button>
                    </div>

                    <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="bg-success" style={{ width: `${pPct}%` }} />
                      <div className="bg-warning" style={{ width: `${lPct}%` }} />
                      <div className="bg-danger" style={{ width: `${aPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Mobile sticky save bar */}
      <div className="glass fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 lg:hidden">
        <span className="text-xs text-muted">
          {counts.unmarked > 0 ? `${counts.unmarked} left` : 'Ready to save'}
        </span>
        <Button
          variant="primary"
          size="sm"
          disabled={!canSave}
          loading={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
          leftIcon={justSaved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        >
          {justSaved ? 'Saved!' : 'Save Attendance'}
        </Button>
      </div>

      {/* Confirm mark all absent */}
      <ConfirmDialog
        open={markAllAbsentOpen}
        title="Mark entire class absent?"
        message={`This will set all ${roster.length} students in ${
          selectedCourse?.code ?? 'this course'
        } as Absent for ${formatDate(selectedDate)}.`}
        confirmLabel="Mark all absent"
        danger
        onConfirm={() => {
          handleBulkStatus('ABSENT');
          setMarkAllAbsentOpen(false);
        }}
        onCancel={() => setMarkAllAbsentOpen(false)}
      />

      {/* Confirm discard unsaved changes on course/date switch */}
      <ConfirmDialog
        open={Boolean(pendingSwitch)}
        title="Discard unsaved changes?"
        message="You have unsaved attendance changes. Switching now will discard them."
        confirmLabel="Discard changes"
        danger
        onConfirm={() => applyPendingSwitch(pendingSwitch)}
        onCancel={() => setPendingSwitch(null)}
      />
    </div>
  );
}

export default FacultyAttendance;
