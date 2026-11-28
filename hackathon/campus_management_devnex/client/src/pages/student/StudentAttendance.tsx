import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  XCircle,
} from 'lucide-react';
import { api } from '@/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CircularProgress } from '@/components/ui/CircularProgress';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { useAuth } from '@/context/AuthContext';
import { classesCanMiss, classesNeededForTarget } from '@/lib/attendance';
import { cn } from '@/lib/cn';
import { calcAttendancePercentage, formatDate } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import type { AttendanceRecord, AttendanceStatus } from '@/types';
import { getErrorMessage } from '@/utils/getErrorMessage';

type StatusFilter = 'ALL' | AttendanceStatus;
type SortDirection = 'desc' | 'asc';
type HeatmapState = 'PRESENT' | 'PARTIAL' | 'LATE' | 'ABSENT' | 'NONE';

const PAGE_SIZE = 10;

function getLastWeekdays(count: number, referenceDate?: string): string[] {
  const base = referenceDate ? new Date(`${referenceDate}T00:00:00.000Z`) : new Date();
  base.setUTCHours(0, 0, 0, 0);
  const dates: string[] = [];

  while (dates.length < count) {
    const day = base.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(base.toISOString().slice(0, 10));
    }
    base.setUTCDate(base.getUTCDate() - 1);
  }
  return dates.reverse();
}

function getStatusBadgeVariant(status: AttendanceStatus): BadgeVariant {
  if (status === 'PRESENT') return 'success';
  if (status === 'LATE') return 'warning';
  return 'danger';
}

function AttendanceSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14 w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
        <Skeleton className="h-52" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

/**
 * Detailed student attendance view with course filters, target calculator,
 * 30-day weekday heatmap, paginated logs, and CSV export.
 */
export function StudentAttendance() {
  const { session } = useAuth();
  const studentId = session?.profileId ?? 0;

  const [selectedCourseId, setSelectedCourseId] = useState<'ALL' | number>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState<number>(1);
  const [activeDayTip, setActiveDayTip] = useState<{ date: string; label: string } | null>(
    null
  );

  const dashboardQuery = useQuery({
    queryKey: ['student', 'dashboard', studentId],
    queryFn: () => api.getStudentDashboard(studentId),
    enabled: studentId > 0,
    placeholderData: keepPreviousData,
  });

  const attendanceQuery = useQuery({
    queryKey: ['student', 'attendance', studentId],
    queryFn: () => api.getStudentAttendance(studentId),
    enabled: studentId > 0,
    placeholderData: keepPreviousData,
  });

  const courseSummaries = dashboardQuery.data?.courseAttendance ?? [];
  const allRecords = attendanceQuery.data ?? [];

  const courseMap = useMemo(() => {
    const map = new Map<number, { code: string; name: string }>();
    for (const item of courseSummaries) {
      map.set(item.course.id, { code: item.course.code, name: item.course.name });
    }
    return map;
  }, [courseSummaries]);

  const courseFilteredRecords = useMemo(() => {
    if (selectedCourseId === 'ALL') return allRecords;
    return allRecords.filter((r) => r.courseId === selectedCourseId);
  }, [allRecords, selectedCourseId]);

  const summaryStats = useMemo(() => {
    const total = courseFilteredRecords.length;
    const present = courseFilteredRecords.filter((r) => r.status === 'PRESENT').length;
    const absent = courseFilteredRecords.filter((r) => r.status === 'ABSENT').length;
    const late = courseFilteredRecords.filter((r) => r.status === 'LATE').length;
    return { total, present, absent, late };
  }, [courseFilteredRecords]);

  // Build 30-weekday heatmap anchored on the latest recorded date (or today)
  const heatmapDays = useMemo(() => {
    const latestDate = allRecords.reduce<string | undefined>(
      (max, r) => (!max || r.date > max ? r.date : max),
      undefined
    );
    const weekdays = getLastWeekdays(30, latestDate);

    const byDate = new Map<string, AttendanceRecord[]>();
    for (const rec of courseFilteredRecords) {
      const list = byDate.get(rec.date) ?? [];
      list.push(rec);
      byDate.set(rec.date, list);
    }

    return weekdays.map((date) => {
      const dayRecords = byDate.get(date) ?? [];
      if (dayRecords.length === 0) {
        return { date, state: 'NONE' as HeatmapState, label: 'No class' };
      }

      const presentCount = dayRecords.filter((r) => r.status === 'PRESENT').length;
      const lateCount = dayRecords.filter((r) => r.status === 'LATE').length;
      const absentCount = dayRecords.filter((r) => r.status === 'ABSENT').length;

      if (absentCount === dayRecords.length) {
        return { date, state: 'ABSENT' as HeatmapState, label: 'Absent' };
      }
      if (absentCount > 0 && presentCount + lateCount > 0) {
        return {
          date,
          state: 'PARTIAL' as HeatmapState,
          label: `Partial (${presentCount + lateCount}/${dayRecords.length} attended)`,
        };
      }
      if (lateCount > 0) {
        return { date, state: 'LATE' as HeatmapState, label: 'Late' };
      }
      return { date, state: 'PRESENT' as HeatmapState, label: 'Present' };
    });
  }, [allRecords, courseFilteredRecords]);

  const tableRecords = useMemo(() => {
    const statusFiltered =
      statusFilter === 'ALL'
        ? courseFilteredRecords
        : courseFilteredRecords.filter((r) => r.status === statusFilter);

    return [...statusFiltered].sort((a, b) =>
      sortDir === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
    );
  }, [courseFilteredRecords, statusFilter, sortDir]);

  const totalPages = Math.max(1, Math.ceil(tableRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return tableRecords.slice(start, start + PAGE_SIZE);
  }, [tableRecords, safePage]);

  const handleCourseChange = (courseId: 'ALL' | number) => {
    setSelectedCourseId(courseId);
    setPage(1);
  };

  const handleStatusChange = (status: StatusFilter) => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleDownloadCsv = () => {
    const rows = tableRecords.map((rec) => {
      const course = courseMap.get(rec.courseId);
      return {
        Date: rec.date,
        'Course Code': course?.code ?? `C-${rec.courseId}`,
        'Course Name': course?.name ?? 'Unknown Course',
        Status: rec.status,
      };
    });
    downloadCsv('attendance-records.csv', rows);
  };

  if (dashboardQuery.isLoading || attendanceQuery.isLoading) {
    return <AttendanceSkeleton />;
  }

  if (dashboardQuery.isError || attendanceQuery.isError) {
    return (
      <ErrorState
        title="Failed to load attendance"
        message={getErrorMessage(
          dashboardQuery.error ?? attendanceQuery.error,
          'Could not retrieve your attendance records right now.'
        )}
        onRetry={() => {
          dashboardQuery.refetch();
          attendanceQuery.refetch();
        }}
      />
    );
  }

  if (allRecords.length === 0) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-6 w-6" />}
        title="No attendance records yet"
        description="Your class attendance logs will show up here once sessions are recorded."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Course filter chips (horizontal scroll with snap on mobile) */}
      <div
        className="flex flex-nowrap items-center gap-2 overflow-x-auto snap-x snap-mandatory pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        role="group"
        aria-label="Filter by course"
      >
        <button
          type="button"
          aria-pressed={selectedCourseId === 'ALL'}
          onClick={() => handleCourseChange('ALL')}
          className={cn(
            'min-h-11 shrink-0 snap-start whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:min-h-0',
            selectedCourseId === 'ALL'
              ? 'border-primary bg-primary/20 text-primary shadow-glow-cyan'
              : 'border-white/10 bg-panel-light/60 text-muted hover:text-text'
          )}
        >
          All courses
        </button>
        {courseSummaries.map((item) => {
          const active = selectedCourseId === item.course.id;
          return (
            <button
              key={item.course.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleCourseChange(item.course.id)}
              className={cn(
                'min-h-11 shrink-0 snap-start whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:min-h-0',
                active
                  ? 'border-primary bg-primary/20 text-primary shadow-glow-cyan'
                  : 'border-white/10 bg-panel-light/60 text-muted hover:text-text'
              )}
            >
              {item.course.code} &mdash; {item.course.name}
            </button>
          );
        })}
      </div>

      {/* Summary StatCards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<CalendarCheck className="h-5 w-5" />}
          label="Total Classes"
          value={summaryStats.total}
          accent="cyan"
        />
        <StatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          label="Present"
          value={summaryStats.present}
          accent="success"
        />
        <StatCard
          icon={<XCircle className="h-5 w-5" />}
          label="Absent"
          value={summaryStats.absent}
          accent="danger"
        />
        <StatCard
          icon={<Clock className="h-5 w-5" />}
          label="Late"
          value={summaryStats.late}
          accent="warning"
        />
      </div>

      {/* Per-course breakdown & target calculator */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {courseSummaries
          .filter((c) => selectedCourseId === 'ALL' || c.course.id === selectedCourseId)
          .map((item) => {
            const attended = item.present + item.late;
            const pct = calcAttendancePercentage(item.present, item.late, item.total);
            const canMiss = classesCanMiss(attended, item.total, 75);
            const needed = classesNeededForTarget(attended, item.total, 75);

            return (
              <Card key={item.course.id} className="flex flex-col items-center text-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {item.course.code}
                </p>
                <h3 className="mt-1 text-base font-semibold text-text">{item.course.name}</h3>

                <div className="my-4">
                  <CircularProgress value={pct} size={116} strokeWidth={10} />
                </div>

                {pct >= 75 ? (
                  <p className="text-xs font-medium text-success">
                    You can miss {canMiss} more {canMiss === 1 ? 'class' : 'classes'} and stay
                    above 75%
                  </p>
                ) : (
                  <p
                    className={cn(
                      'text-xs font-medium',
                      pct < 70 ? 'text-danger' : 'text-warning'
                    )}
                  >
                    Attend the next {needed} {needed === 1 ? 'class' : 'classes'} to reach 75%
                  </p>
                )}
              </Card>
            );
          })}
      </div>

      {/* 30-weekday Heatmap Calendar */}
      <Card
        title="Last 30 weekdays heatmap"
        subtitle="Hover or focus any day cell to inspect status"
      >
        <div className="overflow-x-auto snap-x snap-mandatory pb-2">
          <div
            className="grid min-w-[360px] grid-cols-10 gap-2"
            style={{ gridTemplateColumns: 'repeat(10, minmax(24px, 1fr))' }}
            role="grid"
            aria-label="30-day attendance heatmap"
          >
            {heatmapDays.map((day) => {
              const colorClass =
                day.state === 'PRESENT'
                  ? 'bg-success/80 border-success/60'
                  : day.state === 'LATE' || day.state === 'PARTIAL'
                    ? 'bg-warning/80 border-warning/60'
                    : day.state === 'ABSENT'
                      ? 'bg-danger/80 border-danger/60'
                      : 'bg-white/10 border-white/15';

              return (
                <button
                  key={day.date}
                  type="button"
                  aria-label={`${formatDate(day.date)}: ${day.label}`}
                  title={`${formatDate(day.date)} — ${day.label}`}
                  onMouseEnter={() => setActiveDayTip({ date: day.date, label: day.label })}
                  onFocus={() => setActiveDayTip({ date: day.date, label: day.label })}
                  onMouseLeave={() => setActiveDayTip(null)}
                  onBlur={() => setActiveDayTip(null)}
                  className={cn(
                    'h-8 min-h-[20px] min-w-[20px] w-full snap-start rounded-lg border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    colorClass
                  )}
                />
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-success/80" /> Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-warning/80" /> Late / Partial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-danger/80" /> Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-white/15" /> No class
            </span>
          </div>

          <div aria-live="polite" className="min-h-[1.25rem] text-primary">
            {activeDayTip && (
              <span>
                {formatDate(activeDayTip.date)}: <strong>{activeDayTip.label}</strong>
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Detailed Attendance Records Table */}
      <Card
        title="Attendance log"
        subtitle={`Showing ${tableRecords.length} matching records`}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadCsv}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Download CSV
          </Button>
        }
      >
        {/* Status filter + sort controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex w-full flex-nowrap gap-2 overflow-x-auto snap-x snap-mandatory pb-1 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0"
            role="group"
            aria-label="Filter by status"
          >
            {(['ALL', 'PRESENT', 'ABSENT', 'LATE'] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={statusFilter === status}
                onClick={() => handleStatusChange(status)}
                className={cn(
                  'min-h-11 shrink-0 snap-start rounded-lg border px-3 py-1.5 text-xs font-medium transition sm:min-h-0',
                  statusFilter === status
                    ? 'border-primary bg-primary/20 text-primary'
                    : 'border-white/10 bg-panel-light/50 text-muted hover:text-text'
                )}
              >
                {status === 'ALL' ? 'All' : status[0] + status.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            leftIcon={<ArrowUpDown className="h-3.5 w-3.5" />}
          >
            Date ({sortDir === 'desc' ? 'Newest' : 'Oldest'})
          </Button>
        </div>

        {paginatedRecords.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck className="h-5 w-5" />}
            title="No records match these filters"
            description="Try switching the course or status filter above."
          />
        ) : (
          <>
            {/* Mobile card list below md */}
            <div className="space-y-2.5 md:hidden">
              {paginatedRecords.map((rec) => {
                const course = courseMap.get(rec.courseId);
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-panel-light/50 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text">
                        <span className="text-primary">{course?.code ?? `C-${rec.courseId}`}</span>{' '}
                        &mdash; {course?.name ?? 'Course'}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">{formatDate(rec.date)}</p>
                    </div>
                    <Badge variant={getStatusBadgeVariant(rec.status)} className="shrink-0">
                      {rec.status}
                    </Badge>
                  </div>
                );
              })}
            </div>

            {/* Desktop table at md+ */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted">
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 pr-4">Course</th>
                    <th className="py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {paginatedRecords.map((rec) => {
                    const course = courseMap.get(rec.courseId);
                    return (
                      <tr key={rec.id} className="hover:bg-white/[0.03]">
                        <td className="py-3 pr-4 font-medium text-text">
                          {formatDate(rec.date)}
                        </td>
                        <td className="py-3 pr-4 text-muted">
                          <span className="font-semibold text-primary">
                            {course?.code ?? `C-${rec.courseId}`}
                          </span>{' '}
                          &mdash; {course?.name ?? 'Course'}
                        </td>
                        <td className="py-3 text-right">
                          <Badge variant={getStatusBadgeVariant(rec.status)}>{rec.status}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-muted">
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
                  Previous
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
          </>
        )}
      </Card>
    </div>
  );
}

export default StudentAttendance;
