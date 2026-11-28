import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  FileEdit,
  GraduationCap,
  Plus,
  PlusCircle,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatDateTime, formatRelativeTime } from '@/lib/utils';

const AttendanceChart3D = lazy(() => import('@/components/three/AttendanceChart3D'));
const AuditLogModal = lazy(() => import('@/components/admin/AuditLogModal'));

type ChartMode = '3d' | '2d';

const SEMESTER_COLORS = ['#4fc3f2', '#4b49d9', '#34d399', '#fbbf24', '#f87171', '#a78bfa'];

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

function ActionIcon({ action }: { action: 'CREATE' | 'UPDATE' | 'DELETE' }) {
  if (action === 'CREATE') return <PlusCircle className="h-4 w-4 text-success" />;
  if (action === 'DELETE') return <Trash2 className="h-4 w-4 text-danger" />;
  return <FileEdit className="h-4 w-4 text-primary" />;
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
    </div>
  );
}

/**
 * Institutional admin overview console with data-health checks, analytics charts,
 * department breakdown, and audit trail.
 */
export function AdminDashboard() {
  const reducedMotion = useReducedMotion();

  const [chartMode, setChartMode] = useState<ChartMode>(() =>
    reducedMotion || !checkWebGLAvailable() ? '2d' : '3d'
  );
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  useEffect(() => {
    if (reducedMotion) setChartMode('2d');
  }, [reducedMotion]);

  const statsQuery = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api.getAdminStats(),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.listDepartments(),
  });

  const studentsQuery = useQuery({
    queryKey: ['admin', 'students'],
    queryFn: () => api.listStudents(),
  });

  const facultyQuery = useQuery({
    queryKey: ['admin', 'faculty'],
    queryFn: () => api.listFaculty(),
  });

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses'],
    queryFn: () => api.listCourses(),
  });

  const stats = statsQuery.data;

  const deptChartData = useMemo(
    () =>
      (stats?.attendanceByDepartment ?? []).map((item) => ({
        label: item.department,
        percentage: item.percentage,
      })),
    [stats?.attendanceByDepartment]
  );

  const semesterDonutData = useMemo(
    () =>
      (stats?.studentsBySemester ?? []).map((item) => ({
        name: `Sem ${item.semester}`,
        value: item.count,
      })),
    [stats?.studentsBySemester]
  );

  const trendData = useMemo(
    () =>
      (stats?.attendanceTrend ?? []).map((item) => ({
        dateLabel: item.date.slice(5),
        fullDate: item.date,
        percentage: item.percentage,
      })),
    [stats?.attendanceTrend]
  );

  const departmentSummaryRows = useMemo(() => {
    const depts = departmentsQuery.data ?? [];
    const students = studentsQuery.data ?? [];
    const faculty = facultyQuery.data ?? [];
    const courses = coursesQuery.data ?? [];
    const attByDept = new Map(
      (stats?.attendanceByDepartment ?? []).map((d) => [d.department, d.percentage])
    );

    return depts.map((dept) => ({
      id: dept.id,
      code: dept.code,
      name: dept.name,
      students: students.filter((s) => s.departmentId === dept.id).length,
      faculty: faculty.filter((f) => f.departmentId === dept.id).length,
      courses: courses.filter((c) => c.departmentId === dept.id).length,
      avgAttendance: attByDept.get(dept.code) ?? 0,
    }));
  }, [
    departmentsQuery.data,
    studentsQuery.data,
    facultyQuery.data,
    coursesQuery.data,
    stats?.attendanceByDepartment,
  ]);

  const handleDownloadSummaryCsv = () => {
    const rows = departmentSummaryRows.map((d) => ({
      Code: d.code,
      Department: d.name,
      Students: d.students,
      Faculty: d.faculty,
      Courses: d.courses,
      'Average Attendance %': d.avgAttendance,
    }));
    downloadCsv('campus-department-summary.csv', rows);
  };

  if (statsQuery.isLoading) {
    return <DashboardSkeleton />;
  }

  if (statsQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load admin console</p>
        <p className="mt-1 text-sm text-muted">
          {statsQuery.error instanceof Error ? statsQuery.error.message : 'Please try again.'}
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" onClick={() => statsQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  if (!stats) {
    return (
      <EmptyState
        icon={<Building2 className="h-6 w-6" />}
        title="No campus data available"
        description="Reset or seed the database to inspect campus metrics."
      />
    );
  }

  const healthIssues = [
    stats.unassignedCourses > 0
      ? {
          label: `${stats.unassignedCourses} ${
            stats.unassignedCourses === 1 ? 'course has' : 'courses have'
          } no faculty`,
          to: '/admin/courses?filter=unassigned',
        }
      : null,
    stats.studentsWithoutCourses > 0
      ? {
          label: `${stats.studentsWithoutCourses} ${
            stats.studentsWithoutCourses === 1 ? 'student has' : 'students have'
          } no courses`,
          to: '/admin/students?filter=nocourses',
        }
      : null,
    stats.lowAttendanceCount > 0
      ? {
          label: `${stats.lowAttendanceCount} ${
            stats.lowAttendanceCount === 1 ? 'student' : 'students'
          } below 75% attendance`,
          to: '/admin/students?filter=lowattendance',
        }
      : null,
    stats.expiredNotices > 0
      ? {
          label: `${stats.expiredNotices} expired ${
            stats.expiredNotices === 1 ? 'notice' : 'notices'
          }`,
          to: '/admin/notices?status=expired',
        }
      : null,
  ].filter((item): item is { label: string; to: string } => Boolean(item));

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
              {formatDate(new Date().toISOString())}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-text sm:text-3xl">Admin console</h2>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadSummaryCsv}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Download campus summary (CSV)
            </Button>
            <Link to="/admin/students?new=1">
              <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                Add student
              </Button>
            </Link>
            <Link to="/admin/notices?new=1">
              <Button variant="secondary" size="sm" leftIcon={<Bell className="h-4 w-4" />}>
                Post notice
              </Button>
            </Link>
          </div>
        </div>
      </motion.section>

      {/* Data-health alert strip */}
      {!bannerDismissed && (
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className={
            healthIssues.length > 0
              ? 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/45 bg-warning/10 p-4'
              : 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-success/40 bg-success/10 p-4 text-success'
          }
        >
          {healthIssues.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
              <span className="text-xs font-semibold text-warning">Attention needed:</span>
              {healthIssues.map((issue) => (
                <Link
                  key={issue.to}
                  to={issue.to}
                  className="rounded-full border border-warning/45 bg-panel-light/75 px-3 py-1 text-xs font-medium text-warning transition hover:border-primary hover:text-primary"
                >
                  {issue.label} &rarr;
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              <span>All systems healthy</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss health status"
            className="rounded-md p-1 text-muted hover:bg-white/10 hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}

      {/* Primary 4 StatCards */}
      <motion.section
        initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          icon={<GraduationCap className="h-5 w-5" />}
          label="Students"
          value={stats.totalStudents}
          accent="cyan"
        />
        <StatCard
          icon={<Users className="h-5 w-5" />}
          label="Faculty"
          value={stats.totalFaculty}
          accent="indigo"
        />
        <StatCard
          icon={<BookOpen className="h-5 w-5" />}
          label="Courses"
          value={stats.totalCourses}
          accent="cyan"
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Average Attendance"
          value={stats.avgAttendance}
          suffix="%"
          decimals={1}
          accent={getAttendanceAccent(stats.avgAttendance)}
        />
      </motion.section>

      {/* Secondary 3 compact StatCards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Building2 className="h-4 w-4" />}
          label="Departments"
          value={stats.totalDepartments}
          accent="indigo"
        />
        <StatCard
          icon={<Bell className="h-4 w-4" />}
          label="Active Notices"
          value={stats.noticesCount}
          accent="cyan"
        />
        <StatCard
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Low-Attendance Students"
          value={stats.lowAttendanceCount}
          accent={stats.lowAttendanceCount > 0 ? 'danger' : 'success'}
          trend="Below 75% threshold"
        />
      </section>

      {/* Row 1: Attendance by department (2/3) + Students by semester (1/3) */}
      <section className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Attendance by department"
          subtitle="Campus attendance rate across departments"
          className="lg:col-span-2"
          action={
            <Tabs
              ariaLabel="Department chart mode"
              options={[
                { value: '3d', label: '3D' },
                { value: '2d', label: '2D' },
              ]}
              value={chartMode}
              onChange={setChartMode}
            />
          }
        >
          {chartMode === '3d' ? (
            <Suspense fallback={<Skeleton className="h-[260px] w-full md:h-[320px]" />}>
              <AttendanceChart3D data={deptChartData} />
            </Suspense>
          ) : (
            <div className="h-[260px] w-full md:h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={deptChartData}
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
                  <ReferenceLine y={75} stroke="#4fc3f2" strokeDasharray="4 4" />
                  <Bar dataKey="percentage" radius={[8, 8, 0, 0]}>
                    {deptChartData.map((entry) => (
                      <Cell key={entry.label} fill={getBarHex(entry.percentage)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Students by semester" subtitle="Enrollment distribution">
          <div className="relative h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={semesterDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {semesterDonutData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={SEMESTER_COLORS[idx % SEMESTER_COLORS.length]}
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
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-text">{stats.totalStudents}</span>
              <span className="text-[11px] text-muted">Students</span>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-xs">
            {semesterDonutData.map((entry, idx) => (
              <div key={entry.name} className="flex items-center justify-between px-1">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: SEMESTER_COLORS[idx % SEMESTER_COLORS.length],
                    }}
                  />
                  {entry.name}
                </span>
                <span className="font-semibold text-text">{entry.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Row 2: Campus attendance trend + Recent activity */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card title="Campus attendance trend" subtitle="Last 14 recorded weekdays">
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendData}
                margin={{ top: 14, right: 16, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="smsTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4fc3f2" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#4b49d9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="dateLabel" stroke="#9aa0c7" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#9aa0c7" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0e0f2e',
                    borderColor: 'rgba(79,195,242,0.4)',
                    borderRadius: '12px',
                    color: '#ffffff',
                  }}
                  formatter={(val: number) => [`${val}%`, 'Campus Avg']}
                />
                <ReferenceLine y={75} stroke="#fbbf24" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="percentage"
                  stroke="#4fc3f2"
                  strokeWidth={2}
                  fill="url(#smsTrendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Recent activity"
          subtitle="Latest administrative and academic events"
          action={
            <Button variant="ghost" size="sm" onClick={() => setAuditModalOpen(true)}>
              View all
            </Button>
          }
        >
          {stats.recentActivity.length === 0 ? (
            <EmptyState
              icon={<FileEdit className="h-5 w-5" />}
              title="No recent activity"
              description="Creates, updates, and deletions will appear in the audit trail."
            />
          ) : (
            <div className="space-y-2.5">
              {stats.recentActivity.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-panel-light/45 p-3 text-xs"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      <ActionIcon action={entry.action} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-text">
                        <strong className="text-primary">{entry.userName}</strong> &mdash;{' '}
                        {entry.details}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {entry.entity} &bull; {entry.action}
                      </p>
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
        </Card>
      </section>

      {/* Row 3: Department overview table */}
      <Card title="Department overview" subtitle="Headcounts and average attendance by department">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted">
                <th className="py-2.5 pr-4">Department</th>
                <th className="py-2.5 pr-4 text-right">Students</th>
                <th className="py-2.5 pr-4 text-right">Faculty</th>
                <th className="py-2.5 pr-4 text-right">Courses</th>
                <th className="py-2.5">Avg Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {departmentSummaryRows.map((dept) => (
                <tr key={dept.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <Badge variant="info">{dept.code}</Badge>
                      <span className="font-medium text-text">{dept.name}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-right text-text">{dept.students}</td>
                  <td className="py-3 pr-4 text-right text-text">{dept.faculty}</td>
                  <td className="py-3 pr-4 text-right text-text">{dept.courses}</td>
                  <td className="py-3 w-52">
                    <ProgressBar value={dept.avgAttendance} showValue label="" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Quick action TiltCards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/students" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Students</p>
              <p className="text-xs text-muted">Manage &amp; CSV import</p>
            </div>
            <GraduationCap className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>
        <Link to="/admin/faculty" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Faculty</p>
              <p className="text-xs text-muted">Workload &amp; courses</p>
            </div>
            <Users className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>
        <Link to="/admin/courses" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Courses</p>
              <p className="text-xs text-muted">Assign &amp; enroll students</p>
            </div>
            <BookOpen className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>
        <Link to="/admin/notices" className="block">
          <TiltCard className="flex items-center justify-between p-5">
            <div>
              <p className="text-sm font-semibold text-text">Notices</p>
              <p className="text-xs text-muted">Compose &amp; schedule</p>
            </div>
            <Bell className="h-5 w-5 text-primary" />
          </TiltCard>
        </Link>
      </section>

      {/* Lazy-loaded Full Audit Log Modal */}
      <Suspense fallback={null}>
        <AuditLogModal open={auditModalOpen} onClose={() => setAuditModalOpen(false)} />
      </Suspense>
    </div>
  );
}

export default AdminDashboard;
