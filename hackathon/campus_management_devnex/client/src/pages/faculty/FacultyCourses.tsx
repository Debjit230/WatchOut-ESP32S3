import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  BookOpen,
  CalendarCheck,
  ClipboardEdit,
  Download,
  Search,
  Users,
} from 'lucide-react';
import { api } from '@/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CircularProgress } from '@/components/ui/CircularProgress';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { calculateGrade, getAttendanceColor } from '@/lib/utils';
import type { Course } from '@/types';

type SortKey = 'rollNo' | 'name' | 'attendancePercentage' | 'avgMarksPercentage';
type SortDir = 'asc' | 'desc';

function getGradeBadgeVariant(letter: string): BadgeVariant {
  if (letter === 'O' || letter === 'A+' || letter === 'A') return 'success';
  if (letter === 'B+' || letter === 'B') return 'info';
  if (letter === 'C') return 'warning';
  return 'danger';
}

function CoursesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-full" />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

/**
 * Faculty courses directory with search, semester filtering, and a sortable student roster modal.
 */
export function FacultyCourses() {
  const { session } = useAuth();
  const facultyId = session?.profileId ?? 0;

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 250);
  const [semesterFilter, setSemesterFilter] = useState<string>('ALL');

  const [activeModalCourse, setActiveModalCourse] = useState<Course | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('rollNo');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const dashboardQuery = useQuery({
    queryKey: ['faculty', 'dashboard', facultyId],
    queryFn: () => api.getFacultyDashboard(facultyId),
    enabled: facultyId > 0,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.listDepartments(),
  });

  const overviewQuery = useQuery({
    queryKey: ['course', 'overview', activeModalCourse?.id],
    queryFn: () => api.getCourseOverview(activeModalCourse!.id),
    enabled: Boolean(activeModalCourse),
  });

  const courseStats = dashboardQuery.data?.courseStats ?? [];
  const deptMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const dept of departmentsQuery.data ?? []) {
      map.set(dept.id, dept.code);
    }
    return map;
  }, [departmentsQuery.data]);

  const semesterOptions = useMemo(() => {
    const semesters = Array.from(new Set(courseStats.map((c) => c.course.semester))).sort(
      (a, b) => a - b
    );
    return [
      { value: 'ALL', label: 'All semesters' },
      ...semesters.map((sem) => ({ value: String(sem), label: `Semester ${sem}` })),
    ];
  }, [courseStats]);

  const filteredCourses = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return courseStats.filter((item) => {
      if (semesterFilter !== 'ALL' && String(item.course.semester) !== semesterFilter) {
        return false;
      }
      if (q) {
        const matchesCode = item.course.code.toLowerCase().includes(q);
        const matchesName = item.course.name.toLowerCase().includes(q);
        if (!matchesCode && !matchesName) return false;
      }
      return true;
    });
  }, [courseStats, debouncedSearch, semesterFilter]);

  const sortedRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    const list = (overviewQuery.data ?? []).filter((row) => {
      if (!q) return true;
      return (
        row.student.name.toLowerCase().includes(q) ||
        row.student.rollNo.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'rollNo') cmp = a.student.rollNo.localeCompare(b.student.rollNo);
      else if (sortKey === 'name') cmp = a.student.name.localeCompare(b.student.name);
      else if (sortKey === 'attendancePercentage') {
        cmp = a.attendancePercentage - b.attendancePercentage;
      } else {
        cmp = a.avgMarksPercentage - b.avgMarksPercentage;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [overviewQuery.data, rosterSearch, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleExportRoster = () => {
    if (!activeModalCourse) return;
    const rows = sortedRoster.map((row) => ({
      'Roll No': row.student.rollNo,
      Name: row.student.name,
      Email: row.student.email,
      'Attendance %': row.attendancePercentage,
      'Avg Marks %': row.avgMarksPercentage,
      Grade: calculateGrade(row.avgMarksPercentage).letter,
    }));
    downloadCsv(`${activeModalCourse.code}-roster.csv`, rows);
  };

  if (dashboardQuery.isLoading) {
    return <CoursesSkeleton />;
  }

  if (dashboardQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load courses</p>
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

  if (courseStats.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="h-6 w-6" />}
        title="No courses assigned"
        description="You do not have any courses assigned to you yet."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Search courses"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by course code or name..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="w-full sm:w-52">
            <Select
              label="Semester"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              options={semesterOptions}
            />
          </div>
        </div>
      </Card>

      {/* Course cards grid */}
      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching courses"
          description="Try clearing the search query or choosing another semester."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((item) => {
            const grade = calculateGrade(item.avgMarksPercentage);
            return (
              <Card key={item.course.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info">{item.course.code}</Badge>
                    <Badge variant="default">
                      {deptMap.get(item.course.departmentId) ?? `Dept #${item.course.departmentId}`}
                    </Badge>
                    <Badge variant="default">Sem {item.course.semester}</Badge>
                    <Badge variant="default">{item.course.credits} Cr</Badge>
                  </div>

                  <h3 className="mt-3 text-lg font-semibold text-text">{item.course.name}</h3>

                  <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-panel-light/40 p-4">
                    <CircularProgress
                      value={item.avgAttendance}
                      size={78}
                      strokeWidth={8}
                      label="Avg Attendance"
                    />

                    <div className="space-y-2 text-right">
                      <p className="text-xs text-muted">
                        Enrolled: <strong className="text-text">{item.studentCount}</strong>
                      </p>
                      <p className="text-xs text-muted">
                        Avg Marks:{' '}
                        <strong className="text-text">{item.avgMarksPercentage}%</strong>
                      </p>
                      <div>
                        <Badge variant={getGradeBadgeVariant(grade.letter)}>
                          Avg {grade.letter}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Link to={`/faculty/attendance?course=${item.course.id}`}>
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      leftIcon={<CalendarCheck className="h-3.5 w-3.5" />}
                    >
                      Attendance
                    </Button>
                  </Link>
                  <Link to={`/faculty/marks?course=${item.course.id}`}>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      leftIcon={<ClipboardEdit className="h-3.5 w-3.5" />}
                    >
                      Marks
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full border border-white/10"
                    onClick={() => {
                      setRosterSearch('');
                      setActiveModalCourse(item.course);
                    }}
                    leftIcon={<Users className="h-3.5 w-3.5" />}
                  >
                    Students
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Course Roster Modal */}
      <Modal
        open={Boolean(activeModalCourse)}
        onClose={() => setActiveModalCourse(null)}
        title={
          activeModalCourse
            ? `${activeModalCourse.code} — ${activeModalCourse.name}`
            : 'Course Roster'
        }
        className="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <Input
                aria-label="Search roster"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Search by roll no or student name..."
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={sortedRoster.length === 0}
              onClick={handleExportRoster}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
          </div>

          {overviewQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : overviewQuery.isError ? (
            <div className="text-center py-6">
              <p className="text-sm text-danger">Failed to load course roster</p>
              <Button
                variant="primary"
                size="sm"
                className="mt-3"
                onClick={() => overviewQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : sortedRoster.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No students found"
              description="No enrolled students match your search query."
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden max-h-[55vh] overflow-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-panel text-xs uppercase tracking-wider text-muted">
                    <tr className="border-b border-white/10">
                      <th className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => handleSort('rollNo')}
                          className="inline-flex items-center gap-1 hover:text-primary"
                        >
                          Roll No <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => handleSort('name')}
                          className="inline-flex items-center gap-1 hover:text-primary"
                        >
                          Name <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-2.5 pr-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSort('attendancePercentage')}
                          className="inline-flex items-center gap-1 hover:text-primary"
                        >
                          Attendance % <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleSort('avgMarksPercentage')}
                          className="inline-flex items-center gap-1 hover:text-primary"
                        >
                          Avg Marks % <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sortedRoster.map((row) => {
                      const grade = calculateGrade(row.avgMarksPercentage);
                      const isLow = row.attendancePercentage < 75;
                      return (
                        <tr
                          key={row.student.id}
                          className={cn(
                            'hover:bg-white/[0.03]',
                            isLow && 'border-l-2 border-l-danger bg-danger/[0.04]'
                          )}
                        >
                          <td className="py-2.5 pl-2 pr-3 font-mono text-xs text-primary">
                            {row.student.rollNo}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-text">
                            {row.student.name}
                          </td>
                          <td
                            className={cn(
                              'py-2.5 pr-3 text-right font-semibold',
                              getAttendanceColor(row.attendancePercentage)
                            )}
                          >
                            {row.attendancePercentage}%
                          </td>
                          <td className="py-2.5 text-right">
                            <span className="mr-2 text-xs text-muted">
                              {row.avgMarksPercentage}%
                            </span>
                            <Badge variant={getGradeBadgeVariant(grade.letter)}>
                              {grade.letter}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards */}
              <div className="max-h-[55vh] space-y-2.5 overflow-y-auto md:hidden">
                {sortedRoster.map((row) => {
                  const grade = calculateGrade(row.avgMarksPercentage);
                  const isLow = row.attendancePercentage < 75;
                  return (
                    <div
                      key={row.student.id}
                      className={cn(
                        'rounded-xl border border-white/10 bg-panel-light/50 p-3',
                        isLow && 'border-l-2 border-l-danger'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-primary">
                          {row.student.rollNo}
                        </span>
                        <Badge variant={getGradeBadgeVariant(grade.letter)}>
                          {row.avgMarksPercentage}% ({grade.letter})
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-text">{row.student.name}</p>
                      <p
                        className={cn(
                          'mt-1 text-xs font-medium',
                          getAttendanceColor(row.attendancePercentage)
                        )}
                      >
                        Attendance: {row.attendancePercentage}%
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}

export default FacultyCourses;
