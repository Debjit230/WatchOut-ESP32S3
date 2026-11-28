import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  GraduationCap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CircularProgress } from '@/components/ui/CircularProgress';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard, type StatAccent } from '@/components/ui/StatCard';
import { Tabs } from '@/components/ui/Tabs';
import { TiltCard } from '@/components/ui/TiltCard';
import { useAuth } from '@/context/AuthContext';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useUnreadNotices } from '@/hooks/useUnreadNotices';
import { classesNeededForTarget } from '@/lib/attendance';
import { calculateGrade, formatDate, getGreetingByTime } from '@/lib/utils';
import type { NoticePriority } from '@/types';
import { getErrorMessage } from '@/utils/getErrorMessage';

const AttendanceChart3D = lazy(() => import('@/components/three/AttendanceChart3D'));

type ChartMode = '3d' | '2d';

function checkWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function getAttendanceAccent(pct: number): StatAccent {
  if (pct < 70) return 'danger';
  if (pct < 85) return 'warning';
  return 'success';
}

function getBarHex(pct: number): string {
  if (pct < 70) return '#f87171';
  if (pct < 85) return '#fbbf24';
  return '#34d399';
}

function getPriorityVariant(priority: NoticePriority): BadgeVariant {
  if (priority === 'URGENT') return 'danger';
  if (priority === 'IMPORTANT') return 'warning';
  return 'default';
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}

/**
 * Student overview dashboard displaying attendance health, marks, notices, and quick links.
 */
export function StudentDashboard() {
  const { session, user } = useAuth();
  const isMobile = useIsMobile();
  const reducedMotion = useReducedMotion();
  const studentId = session?.profileId ?? 0;

  const [chartMode, setChartMode] = useState<ChartMode>(() =>
    reducedMotion || !checkWebGLAvailable() ? '2d' : '3d'
  );

  useEffect(() => {
    if (reducedMotion) {
      setChartMode('2d');
    }
  }, [reducedMotion]);

  const dashboardQuery = useQuery({
    queryKey: ['student', 'dashboard', studentId],
    queryFn: () => api.getStudentDashboard(studentId),
    enabled: studentId > 0,
    placeholderData: keepPreviousData,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.listDepartments(),
    placeholderData: keepPreviousData,
  });

  const noticesQuery = useQuery({
    queryKey: ['student', 'notices', studentId],
    queryFn: () => api.getNotices('STUDENTS'),
    enabled: studentId > 0,
    placeholderData: keepPreviousData,
  });

  const allNotices = useMemo(() => {
    const now = Date.now();
    return (noticesQuery.data ?? []).filter(
      (n) => !n.expiresAt || new Date(n.expiresAt).getTime() >= now
    );
  }, [noticesQuery.data]);

  const { unreadCount } = useUnreadNotices(allNotices, user?.id);

  const dashboard = dashboardQuery.data;

  const department = useMemo(
    () => (departmentsQuery.data ?? []).find((d) => d.id === dashboard?.student.departmentId),
    [departmentsQuery.data, dashboard?.student.departmentId]
  );

  const attendanceTotals = useMemo(() => {
    if (!dashboard) {
      return { present: 0, absent: 0, late: 0, total: 0, neededFor75: 0 };
    }
    const present = dashboard.courseAttendance.reduce((sum, c) => sum + c.present, 0);
    const absent = dashboard.courseAttendance.reduce((sum, c) => sum + c.absent, 0);
    const late = dashboard.courseAttendance.reduce((sum, c) => sum + c.late, 0);
    const total = dashboard.courseAttendance.reduce((sum, c) => sum + c.total, 0);
    const neededFor75 = classesNeededForTarget(present + late, total, 75);
    return { present, absent, late, total, neededFor75 };
  }, [dashboard]);

  const attendanceChartData = useMemo(
    () =>
      (dashboard?.courseAttendance ?? []).map((item) => ({
        label: item.course.code,
        courseName: item.course.name,
        percentage: item.percentage,
      })),
    [dashboard?.courseAttendance]
  );

  const marksChartData = useMemo(
    () =>
      (dashboard?.marksSummary ?? []).map((item) => ({
        code: item.course.code,
        name: item.course.name,
        percentage: item.percentage,
      })),
    [dashboard?.marksSummary]
  );

  const latestNotices = useMemo(() => {
    if (allNotices.length > 0) return allNotices.slice(0, 4);
    return (dashboard?.recentNotices ?? []).slice(0, 4);
  }, [allNotices, dashboard?.recentNotices]);

  if (dashboardQuery.isLoading) {
    return <DashboardSkeleton />;
  }

  if (dashboardQuery.isError) {
    return (
      <ErrorState
        title="Unable to load student dashboard"
        message={getErrorMessage(dashboardQuery.error)}
        onRetry={() => dashboardQuery.refetch()}
      />
    );
  }

  if (!dashboard) {
    return (
      <EmptyState
        icon={<GraduationCap className="h-6 w-6" />}
        title="No student profile available"
        description="We could not find enrollment or dashboard records for your account."
      />
    );
  }

  const { student, overallAttendance, courseAttendance, marksSummary, cgpaEstimate } = dashboard;
  const firstName = student.name.split(' ')[0];
  const greeting = getGreetingByTime();
  const isBelow75 = overallAttendance < 75;
  const isCritical = overallAttendance < 70;

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass rounded-2xl p-6"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {greeting}, {firstName}
            </p>
            <h2 className="mt-1 truncate text-2xl font-bold text-text sm:text-3xl">
              {student.name}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="info">{student.rollNo}</Badge>
            <Badge variant="default">{department?.code ?? `Dept #${student.departmentId}`}</Badge>
            <Badge variant="default">Semester {student.semester}</Badge>
            <Badge variant="default">Batch {student.batchYear}</Badge>
          </div>
        </div>
      </motion.section>

      {/* Low attendance warning banner */}
      {isBelow75 && (
        <motion.div
          role="alert"
          initial={reducedMotion ? undefined : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className={
            isCritical
              ? 'flex flex-col gap-3 rounded-2xl border border-danger/50 bg-danger/15 p-4 text-danger sm:flex-row sm:items-center sm:justify-between'
              : 'flex flex-col gap-3 rounded-2xl border border-warning/50 bg-warning/15 p-4 text-warning sm:flex-row sm:items-center sm:justify-between'
          }
        >
          <div className="flex min-w-0 items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                Low Attendance Warning ({overallAttendance}%)
              </p>
              <p className="text-xs opacity-90">
                You need to attend {attendanceTotals.neededFor75} more classes to reach 75%.
              </p>
            </div>
          </div>
          <Link to="/student/attendance" className="shrink-0">
            <Button variant={isCritical ? 'danger' : 'secondary'} size="sm">
              View Attendance
            </Button>
          </Link>
        </motion.div>
      )}

      {/* 4 StatCards */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          icon={<CalendarCheck className="h-5 w-5" />}
          label="Overall Attendance"
          value={overallAttendance}
          suffix="%"
          decimals={1}
          accent={getAttendanceAccent(overallAttendance)}
          trend={`${attendanceTotals.present + attendanceTotals.late} / ${attendanceTotals.total} attended`}
        />
        <StatCard
          icon={<Award className="h-5 w-5" />}
          label="Estimated CGPA"
          value={cgpaEstimate}
          decimals={2}
          accent="cyan"
          trend="Out of 10.0 grade scale"
        />
        <StatCard
          icon={<BookOpen className="h-5 w-5" />}
          label="Courses Enrolled"
          value={courseAttendance.length}
          accent="indigo"
          trend={`Semester ${student.semester} active subjects`}
        />
        <StatCard
          icon={<Bell className="h-5 w-5" />}
          label="Unread Notices"
          value={unreadCount}
          accent={unreadCount > 0 ? 'warning' : 'success'}
          trend={unreadCount > 0 ? 'Check campus announcements' : 'All caught up'}
        />
      </motion.section>

      {/* Row 1: Attendance by course (2/3) + Overall ring (1/3) */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="grid gap-6 lg:grid-cols-3"
      >
        <Card
          title="Attendance by course"
          subtitle="75% institutional threshold highlighted"
          className="lg:col-span-2"
          action={
            <Tabs
              ariaLabel="Chart display mode"
              options={[
                { value: '3d', label: '3D' },
                { value: '2d', label: '2D' },
              ]}
              value={chartMode}
              onChange={setChartMode}
            />
          }
        >
          {attendanceChartData.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" />}
              title="No attendance data"
              description="Course attendance records will appear here once classes begin."
            />
          ) : chartMode === '3d' ? (
            <Suspense fallback={<Skeleton className="h-[260px] w-full md:h-[320px]" />}>
              <AttendanceChart3D data={attendanceChartData} />
            </Suspense>
          ) : (
            <div className="h-[260px] min-h-[260px] w-full min-w-0 md:h-[320px] md:min-h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attendanceChartData}
                  margin={{ top: 16, right: 12, left: isMobile ? 4 : -12, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#9aa0c7" fontSize={isMobile ? 10 : 12} />
                  <YAxis
                    hide={isMobile}
                    domain={[0, 100]}
                    stroke="#9aa0c7"
                    fontSize={12}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0e0f2e',
                      borderColor: 'rgba(79,195,242,0.4)',
                      borderRadius: '12px',
                      color: '#ffffff',
                    }}
                    formatter={(val: number) => [`${val}%`, 'Attendance']}
                  />
                  <ReferenceLine
                    y={75}
                    stroke="#4fc3f2"
                    strokeDasharray="4 4"
                    label={{ value: '75%', fill: '#4fc3f2', fontSize: 11, position: 'right' }}
                  />
                  <Bar dataKey="percentage" radius={[8, 8, 0, 0]}>
                    {attendanceChartData.map((entry) => (
                      <Cell key={entry.label} fill={getBarHex(entry.percentage)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Accessible chart summary */}
          <p className="sr-only">
            Attendance percentages by course:{' '}
            {attendanceChartData.map((d) => `${d.courseName} ${d.percentage}%`).join(', ')}.
          </p>
        </Card>

        <Card
          title="Overall attendance"
          subtitle="Present & late combined"
          className="flex flex-col items-center justify-between"
        >
          <div className="my-4 flex flex-1 items-center justify-center">
            <CircularProgress value={overallAttendance} size={168} strokeWidth={13} />
          </div>

          <div className="grid w-full grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center text-xs">
            <div>
              <p className="font-bold text-success">{attendanceTotals.present}</p>
              <p className="text-muted">Present</p>
            </div>
            <div>
              <p className="font-bold text-warning">{attendanceTotals.late}</p>
              <p className="text-muted">Late</p>
            </div>
            <div>
              <p className="font-bold text-danger">{attendanceTotals.absent}</p>
              <p className="text-muted">Absent</p>
            </div>
          </div>
        </Card>
      </motion.section>

      {/* Row 2: Course progress + Marks overview */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <Card title="Course progress" subtitle="Attendance and current assessment grade">
          {courseAttendance.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No enrolled courses"
              description="Course progress will appear once you are enrolled in subjects."
            />
          ) : (
            <div className="space-y-4">
              {courseAttendance.map((item) => {
                const markItem = marksSummary.find((m) => m.course.id === item.course.id);
                const markPct = markItem?.percentage ?? 0;
                const grade = calculateGrade(markPct);
                const badgeVariant: BadgeVariant =
                  grade.letter === 'F'
                    ? 'danger'
                    : grade.letter === 'C' || grade.letter === 'B'
                      ? 'warning'
                      : 'success';

                return (
                  <div
                    key={item.course.id}
                    className="rounded-xl border border-white/10 bg-panel-light/50 p-3.5"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-text">
                          {item.course.name}
                        </p>
                        <p className="text-xs text-muted">
                          {item.course.code} &bull; {item.course.credits} Credits
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs font-medium text-muted">
                          Marks: <strong className="text-text">{markPct}%</strong>
                        </span>
                        <Badge variant={badgeVariant}>{grade.letter}</Badge>
                      </div>
                    </div>
                    <ProgressBar value={item.percentage} label="Attendance" />
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Marks overview" subtitle="Aggregate score percentage per course">
          {marksChartData.length === 0 ? (
            <EmptyState
              icon={<Award className="h-5 w-5" />}
              title="No marks published"
              description="Exam marks will appear here once faculty upload scores."
            />
          ) : (
            <div className="h-[280px] min-h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={marksChartData}
                  margin={{ top: 16, right: 12, left: isMobile ? 4 : -12, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="code" stroke="#9aa0c7" fontSize={isMobile ? 10 : 12} />
                  <YAxis
                    hide={isMobile}
                    domain={[0, 100]}
                    stroke="#9aa0c7"
                    fontSize={12}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0e0f2e',
                      borderColor: 'rgba(79,195,242,0.4)',
                      borderRadius: '12px',
                      color: '#ffffff',
                    }}
                    formatter={(val: number) => [`${val}%`, 'Score']}
                  />
                  <Bar dataKey="percentage" radius={[8, 8, 0, 0]} fill="#4fc3f2">
                    {marksChartData.map((entry, idx) => (
                      <Cell
                        key={entry.code}
                        fill={idx % 2 === 0 ? '#4fc3f2' : '#4b49d9'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="sr-only">
            Marks percentage per course:{' '}
            {marksChartData.map((m) => `${m.name} ${m.percentage}%`).join(', ')}.
          </p>
        </Card>
      </motion.section>

      {/* Row 3: Recent notices */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <Card
          title="Recent notices"
          subtitle="Latest campus announcements for students"
          action={
            <Link to="/student/notices">
              <Button variant="ghost" size="sm">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          }
        >
          {latestNotices.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title="No recent notices"
              description="You are all caught up on campus announcements."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {latestNotices.map((notice) => (
                <div
                  key={notice.id}
                  className="rounded-xl border border-white/10 bg-panel-light/50 p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Badge variant={getPriorityVariant(notice.priority)}>
                      {notice.priority === 'URGENT' && (
                        <span className="h-2 w-2 animate-pulse rounded-full bg-danger" />
                      )}
                      <span>{notice.priority}</span>
                    </Badge>
                    <span className="text-xs text-muted">{formatDate(notice.createdAt)}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-text">{notice.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                    {notice.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </motion.section>

      {/* Quick links row */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Link to="/student/attendance" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Attendance</p>
              <p className="text-xs text-muted">Heatmap, records &amp; CSV export</p>
            </div>
            <CalendarCheck className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>

        <Link to="/student/results" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Results</p>
              <p className="text-xs text-muted">Grades, charts &amp; report card</p>
            </div>
            <Award className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>

        <Link to="/student/notices" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Notices</p>
              <p className="text-xs text-muted">Search &amp; manage unread alerts</p>
            </div>
            <Bell className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>
      </section>
    </div>
  );
}

export default StudentDashboard;
