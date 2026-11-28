import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardEdit,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard, type StatAccent } from '@/components/ui/StatCard';
import { Tabs } from '@/components/ui/Tabs';
import { TiltCard } from '@/components/ui/TiltCard';
import { useAuth } from '@/context/AuthContext';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { isWeekend, todayStr } from '@/lib/dates';
import { getGreetingByTime, getInitials } from '@/lib/utils';

const AttendanceChart3D = lazy(() => import('@/components/three/AttendanceChart3D'));

type ChartMode = '3d' | '2d';

const DIST_COLORS: Record<string, string> = {
  '0-39': '#f87171',
  '40-59': '#fbbf24',
  '60-79': '#4fc3f2',
  '80-100': '#34d399',
};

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

function getBarHex(pct: number): string {
  if (pct < 70) return '#f87171';
  if (pct < 85) return '#fbbf24';
  return '#34d399';
}

function getAttendanceAccent(pct: number): StatAccent {
  if (pct < 70) return 'danger';
  if (pct < 85) return 'warning';
  return 'success';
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
 * Faculty overview dashboard showing course attendance comparison, marks distribution,
 * at-risk students, pending tasks, and quick navigation cards.
 */
export function FacultyDashboard() {
  const { session } = useAuth();
  const reducedMotion = useReducedMotion();
  const facultyId = session?.profileId ?? 0;

  const [chartMode, setChartMode] = useState<ChartMode>(() =>
    reducedMotion || !checkWebGLAvailable() ? '2d' : '3d'
  );

  useEffect(() => {
    if (reducedMotion) setChartMode('2d');
  }, [reducedMotion]);

  const dashboardQuery = useQuery({
    queryKey: ['faculty', 'dashboard', facultyId],
    queryFn: () => api.getFacultyDashboard(facultyId),
    enabled: facultyId > 0,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.listDepartments(),
  });

  const dashboard = dashboardQuery.data;
  const department = useMemo(
    () => (departmentsQuery.data ?? []).find((d) => d.id === dashboard?.faculty.departmentId),
    [departmentsQuery.data, dashboard?.faculty.departmentId]
  );

  const courseChartData = useMemo(
    () =>
      (dashboard?.courseStats ?? []).map((item) => ({
        label: item.course.code,
        courseName: item.course.name,
        percentage: item.avgAttendance,
      })),
    [dashboard?.courseStats]
  );

  const isTodayWeekend = isWeekend(todayStr());

  if (dashboardQuery.isLoading) {
    return <DashboardSkeleton />;
  }

  if (dashboardQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load faculty dashboard</p>
        <p className="mt-1 text-sm text-muted">
          {dashboardQuery.error instanceof Error
            ? dashboardQuery.error.message
            : 'Please try again.'}
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" onClick={() => dashboardQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  if (!dashboard) {
    return (
      <EmptyState
        icon={<BookOpen className="h-6 w-6" />}
        title="No faculty profile found"
        description="Contact an administrator to link your faculty profile."
      />
    );
  }

  const {
    faculty,
    totalCourses,
    totalStudents,
    avgAttendance,
    pendingAttendanceToday,
    pendingMarks,
    atRiskStudents,
    marksDistribution,
  } = dashboard;

  const greeting = getGreetingByTime();
  const showPendingTodayBanner = !isTodayWeekend && pendingAttendanceToday.length > 0;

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
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {greeting}, {faculty.name}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-text sm:text-3xl">
              Faculty Workspace
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="info">{faculty.employeeId}</Badge>
            <Badge variant="default">{faculty.designation}</Badge>
            <Badge variant="default">{department?.code ?? `Dept #${faculty.departmentId}`}</Badge>
          </div>
        </div>
      </motion.section>

      {/* Pending today attendance banner (weekdays only) */}
      {showPendingTodayBanner && (
        <motion.div
          role="alert"
          initial={reducedMotion ? undefined : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col gap-3 rounded-2xl border border-warning/50 bg-warning/15 p-4 text-warning sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                Attendance pending today:{' '}
                {pendingAttendanceToday.map((p) => p.course.code).join(', ')}
              </p>
              <p className="text-xs opacity-90">
                Record today&apos;s session attendance to keep student percentages up to date.
              </p>
            </div>
          </div>
          <Link
            to={`/faculty/attendance?course=${pendingAttendanceToday[0].course.id}`}
            className="shrink-0"
          >
            <Button variant="primary" size="sm">
              Mark now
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
          icon={<BookOpen className="h-5 w-5" />}
          label="Courses"
          value={totalCourses}
          accent="cyan"
          trend="Assigned this term"
        />
        <StatCard
          icon={<Users className="h-5 w-5" />}
          label="Total Students"
          value={totalStudents}
          accent="indigo"
          trend="Across assigned courses"
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Average Attendance"
          value={avgAttendance}
          suffix="%"
          decimals={1}
          accent={getAttendanceAccent(avgAttendance)}
          trend="Present + Late combined"
        />
        <StatCard
          icon={<ClipboardEdit className="h-5 w-5" />}
          label="Pending Marks Entries"
          value={pendingMarks.length}
          accent={pendingMarks.length > 0 ? 'warning' : 'success'}
          trend="Course / exam sets with missing scores"
        />
      </motion.section>

      {/* Row 1: Course comparison (2/3) + Marks distribution (1/3) */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="grid gap-6 lg:grid-cols-3"
      >
        <Card
          title="Course comparison"
          subtitle="Average attendance across your assigned courses"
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
          {courseChartData.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No assigned courses"
              description="Courses assigned to you will appear here."
            />
          ) : chartMode === '3d' ? (
            <Suspense fallback={<Skeleton className="h-[260px] w-full md:h-[320px]" />}>
              <AttendanceChart3D data={courseChartData} />
            </Suspense>
          ) : (
            <div className="h-[260px] w-full md:h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={courseChartData}
                  margin={{ top: 16, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#9aa0c7" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#9aa0c7" fontSize={12} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0e0f2e',
                      borderColor: 'rgba(79,195,242,0.4)',
                      borderRadius: '12px',
                      color: '#ffffff',
                    }}
                    formatter={(val: number) => [`${val}%`, 'Avg Attendance']}
                  />
                  <ReferenceLine
                    y={75}
                    stroke="#4fc3f2"
                    strokeDasharray="4 4"
                    label={{ value: '75%', fill: '#4fc3f2', fontSize: 11, position: 'right' }}
                  />
                  <Bar dataKey="percentage" radius={[8, 8, 0, 0]}>
                    {courseChartData.map((entry) => (
                      <Cell key={entry.label} fill={getBarHex(entry.percentage)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="sr-only">
            Average attendance per course:{' '}
            {courseChartData.map((c) => `${c.courseName} ${c.percentage}%`).join(', ')}.
          </p>
        </Card>

        <Card title="Marks distribution" subtitle="Student score bands across courses">
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={marksDistribution}
                  dataKey="count"
                  nameKey="range"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {marksDistribution.map((entry) => (
                    <Cell
                      key={entry.range}
                      fill={DIST_COLORS[entry.range] ?? '#4fc3f2'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0e0f2e',
                    borderColor: 'rgba(79,195,242,0.4)',
                    borderRadius: '12px',
                    color: '#ffffff',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs">
            {marksDistribution.map((bucket) => (
              <div key={bucket.range} className="flex items-center justify-between px-1">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: DIST_COLORS[bucket.range] ?? '#4fc3f2' }}
                  />
                  {bucket.range}%
                </span>
                <span className="font-semibold text-text">{bucket.count}</span>
              </div>
            ))}
          </div>
        </Card>
      </motion.section>

      {/* Row 2: Students at risk + Pending marks */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <Card title="Students at risk" subtitle="Enrolled students below 75% attendance">
          {atRiskStudents.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Everyone is on track"
              description="No students in your courses are currently below 75% attendance."
            />
          ) : (
            <div className="space-y-3">
              {atRiskStudents.map((item) => {
                const isSevere = item.attendancePercentage < 65;
                return (
                  <div
                    key={`${item.student.id}-${item.course.id}`}
                    className="flex flex-col gap-2 rounded-xl border border-white/10 bg-panel-light/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger/15 text-xs font-bold text-danger">
                        {getInitials(item.student.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text">
                          {item.student.name}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {item.student.rollNo} &bull; {item.course.code}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:w-44">
                      <div className="flex-1">
                        <ProgressBar value={item.attendancePercentage} showValue={false} />
                      </div>
                      <Badge variant={isSevere ? 'danger' : 'warning'}>
                        {item.attendancePercentage}%
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Pending marks" subtitle="Exam types with ungraded students">
          {pendingMarks.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="All exams graded"
              description="Every enrolled student has scores entered across all exams."
            />
          ) : (
            <div className="space-y-3">
              {pendingMarks.map((item) => (
                <div
                  key={`${item.course.id}-${item.examType}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-panel-light/50 p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{item.course.code}</Badge>
                      <Badge variant="warning">{item.examType}</Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-muted">
                      {item.missingCount}{' '}
                      {item.missingCount === 1 ? 'student' : 'students'} missing
                    </p>
                  </div>

                  <Link to={`/faculty/marks?course=${item.course.id}&exam=${item.examType}`}>
                    <Button variant="secondary" size="sm">
                      Enter marks
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>
      </motion.section>

      {/* Row 3: Quick action TiltCards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/faculty/attendance" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Take attendance</p>
              <p className="text-xs text-muted">Mark today&apos;s session</p>
            </div>
            <CalendarCheck className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>

        <Link to="/faculty/marks" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Enter marks</p>
              <p className="text-xs text-muted">Spreadsheet &amp; CSV import</p>
            </div>
            <ClipboardEdit className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>

        <Link to="/faculty/courses" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">My courses</p>
              <p className="text-xs text-muted">Rosters &amp; course stats</p>
            </div>
            <BookOpen className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>

        <Link to="/faculty/notices" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Notices</p>
              <p className="text-xs text-muted">Faculty announcements</p>
            </div>
            <Bell className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>
      </section>
    </div>
  );
}

export default FacultyDashboard;
