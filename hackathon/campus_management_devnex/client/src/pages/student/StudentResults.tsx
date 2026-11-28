import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  BookOpen,
  ChevronDown,
  HelpCircle,
  Printer,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Modal } from '@/components/ui/Modal';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { useAuth } from '@/context/AuthContext';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/cn';
import { calculateGrade, formatDate } from '@/lib/utils';
import type { ExamType } from '@/types';
import { getErrorMessage } from '@/utils/getErrorMessage';

const EXAM_ORDER: ExamType[] = ['ASSIGNMENT', 'INTERNAL', 'MIDTERM', 'FINAL'];

const GRADE_GUIDE = [
  { letter: 'O', range: '90% – 100%', points: 10, note: 'Outstanding' },
  { letter: 'A+', range: '80% – 89%', points: 9, note: 'Excellent' },
  { letter: 'A', range: '70% – 79%', points: 8, note: 'Very Good' },
  { letter: 'B+', range: '60% – 69%', points: 7, note: 'Good' },
  { letter: 'B', range: '50% – 59%', points: 6, note: 'Above Average' },
  { letter: 'C', range: '40% – 49%', points: 5, note: 'Pass' },
  { letter: 'F', range: 'Below 40%', points: 0, note: 'Fail / Repeat' },
];

function getGradeBadgeVariant(letter: string): BadgeVariant {
  if (letter === 'O' || letter === 'A+' || letter === 'A') return 'success';
  if (letter === 'B+' || letter === 'B') return 'info';
  if (letter === 'C') return 'warning';
  return 'danger';
}

function ResultsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
      <Skeleton className="h-44 w-full" />
      <Skeleton className="h-44 w-full" />
    </div>
  );
}

/**
 * Student academic results page with accordion course breakdowns, Radar & Bar charts,
 * Grade guide modal, and a print-ready report card.
 */
export function StudentResults() {
  const { session } = useAuth();
  const isMobile = useIsMobile();
  const studentId = session?.profileId ?? 0;

  const [expandedCourses, setExpandedCourses] = useState<Record<number, boolean>>({});
  const [gradeModalOpen, setGradeModalOpen] = useState(false);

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

  const dashboard = dashboardQuery.data;
  const marksSummary = dashboard?.marksSummary ?? [];

  const department = useMemo(
    () => (departmentsQuery.data ?? []).find((d) => d.id === dashboard?.student.departmentId),
    [departmentsQuery.data, dashboard?.student.departmentId]
  );

  const summaryMetrics = useMemo(() => {
    if (marksSummary.length === 0) {
      return {
        overallPct: 0,
        bestSubject: null as (typeof marksSummary)[number] | null,
        needsAttention: null as (typeof marksSummary)[number] | null,
      };
    }

    const totalObtained = marksSummary.reduce((sum, item) => sum + item.totalObtained, 0);
    const totalMax = marksSummary.reduce((sum, item) => sum + item.totalMax, 0);
    const overallPct =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;

    const sorted = [...marksSummary].sort((a, b) => b.percentage - a.percentage);
    return {
      overallPct,
      bestSubject: sorted[0] ?? null,
      needsAttention: sorted[sorted.length - 1] ?? null,
    };
  }, [marksSummary]);

  const radarData = useMemo(
    () =>
      marksSummary.map((item) => ({
        subject: item.course.code,
        fullName: item.course.name,
        percentage: item.percentage,
      })),
    [marksSummary]
  );

  const examBarData = useMemo(
    () =>
      marksSummary.map((item) => {
        const getExamPct = (type: ExamType): number => {
          const rec = item.marks.find((m) => m.examType === type);
          if (!rec || rec.maxMarks <= 0) return 0;
          return Math.round((rec.marksObtained / rec.maxMarks) * 1000) / 10;
        };

        return {
          code: item.course.code,
          Assignment: getExamPct('ASSIGNMENT'),
          Internal: getExamPct('INTERNAL'),
          Midterm: getExamPct('MIDTERM'),
        };
      }),
    [marksSummary]
  );

  const toggleCourse = (courseId: number) => {
    setExpandedCourses((prev) => ({ ...prev, [courseId]: !prev[courseId] }));
  };

  if (dashboardQuery.isLoading) {
    return <ResultsSkeleton />;
  }

  if (dashboardQuery.isError) {
    return (
      <ErrorState
        title="Failed to load results"
        message={getErrorMessage(dashboardQuery.error)}
        onRetry={() => dashboardQuery.refetch()}
      />
    );
  }

  if (!dashboard || marksSummary.length === 0) {
    return (
      <EmptyState
        icon={<Award className="h-6 w-6" />}
        title="No results published yet"
        description="Your exam scores and grade breakdowns will appear here once uploaded."
      />
    );
  }

  return (
    <>
      {/* Screen UI (hidden when printing) */}
      <div className="no-print space-y-6">
        {/* Top actions */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setGradeModalOpen(true)}
            leftIcon={<HelpCircle className="h-4 w-4" />}
          >
            Grade guide
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => window.print()}
            leftIcon={<Printer className="h-4 w-4" />}
          >
            Print report card
          </Button>
        </div>

        {/* Summary row */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={<TrendingUp className="h-5 w-5" />}
            label="Overall Percentage"
            value={summaryMetrics.overallPct}
            suffix="%"
            decimals={1}
            accent={
              summaryMetrics.overallPct >= 75
                ? 'success'
                : summaryMetrics.overallPct >= 50
                  ? 'warning'
                  : 'danger'
            }
          />
          <StatCard
            icon={<Award className="h-5 w-5" />}
            label="Estimated CGPA"
            value={dashboard.cgpaEstimate}
            decimals={2}
            accent="cyan"
            trend="Weighted by course credits"
          />
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-muted">
                  Best Subject
                </p>
                <p className="mt-2 truncate text-lg font-bold text-success">
                  {summaryMetrics.bestSubject?.course.code ?? '—'}
                </p>
                <p className="mt-1 truncate text-xs text-muted">
                  {summaryMetrics.bestSubject
                    ? `${summaryMetrics.bestSubject.course.name} (${summaryMetrics.bestSubject.percentage}%)`
                    : 'N/A'}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-success/35 bg-success/10 text-success">
                <BookOpen className="h-5 w-5" />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-muted">
                  Needs Attention
                </p>
                <p className="mt-2 truncate text-lg font-bold text-warning">
                  {summaryMetrics.needsAttention?.course.code ?? '—'}
                </p>
                <p className="mt-1 truncate text-xs text-muted">
                  {summaryMetrics.needsAttention
                    ? `${summaryMetrics.needsAttention.course.name} (${summaryMetrics.needsAttention.percentage}%)`
                    : 'N/A'}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-warning/35 bg-warning/10 text-warning">
                <AlertCircle className="h-5 w-5" />
              </div>
            </div>
          </Card>
        </div>

        {/* Charts Row */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Subject performance profile" subtitle="Percentage score across enrolled courses">
            <div className="h-[290px] min-h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.12)" />
                  <PolarAngleAxis
                    dataKey="subject"
                    stroke="#9aa0c7"
                    fontSize={isMobile ? 10 : 12}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    stroke="#9aa0c7"
                    fontSize={10}
                    tick={!isMobile}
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
                  <Radar
                    name="Percentage"
                    dataKey="percentage"
                    stroke="#4fc3f2"
                    fill="#4fc3f2"
                    fillOpacity={0.3}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <p className="sr-only">
              Radar summary of course scores:{' '}
              {radarData.map((r) => `${r.fullName} ${r.percentage}%`).join(', ')}.
            </p>
          </Card>

          <Card
            title="Exam comparison"
            subtitle="Percentage comparison across Assignment, Internal & Midterm"
          >
            <div className="h-[290px] min-h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={examBarData}
                  margin={{ top: 12, right: 12, left: isMobile ? 4 : -12, bottom: 4 }}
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
                    formatter={(val: number) => [`${val}%`]}
                  />
                  <Legend
                    wrapperStyle={{
                      fontSize: '12px',
                      color: '#9aa0c7',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  />
                  <Bar dataKey="Assignment" fill="#4fc3f2" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Internal" fill="#4b49d9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Midterm" fill="#34d399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="sr-only">
              Exam comparison per course across Assignment, Internal, and Midterm assessments.
            </p>
          </Card>
        </div>

        {/* Per-course expandable accordions */}
        <div className="space-y-4">
          {marksSummary.map((item) => {
            const isOpen = Boolean(expandedCourses[item.course.id]);
            const courseGrade = calculateGrade(item.percentage);

            return (
              <Card key={item.course.id} className="p-0 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleCourse(item.course.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {item.course.code} &bull; {item.course.credits} Credits
                    </p>
                    <h3 className="mt-0.5 truncate text-base font-semibold text-text">
                      {item.course.name}
                    </h3>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-bold text-text">
                        {item.totalObtained} / {item.totalMax}
                      </p>
                      <p className="text-xs text-muted">{item.percentage}%</p>
                    </div>
                    <Badge variant={getGradeBadgeVariant(courseGrade.letter)}>
                      {courseGrade.letter}
                    </Badge>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-muted transition-transform duration-200',
                        isOpen && 'rotate-180'
                      )}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-white/10 bg-panel/40 px-5 py-4 space-y-3">
                    {EXAM_ORDER.map((examType) => {
                      const mark = item.marks.find((m) => m.examType === examType);
                      if (!mark) {
                        return (
                          <div
                            key={examType}
                            className="flex items-center justify-between rounded-xl border border-dashed border-white/10 px-4 py-3 text-sm"
                          >
                            <span className="font-medium text-muted">{examType}</span>
                            <span className="text-xs italic text-muted">Not published yet</span>
                          </div>
                        );
                      }

                      const examPct =
                        mark.maxMarks > 0
                          ? Math.round((mark.marksObtained / mark.maxMarks) * 1000) / 10
                          : 0;
                      const examGrade = calculateGrade(examPct);

                      return (
                        <div
                          key={examType}
                          className="rounded-xl border border-white/10 bg-panel-light/40 p-3.5"
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-sm font-semibold text-text">{examType}</span>
                              {mark.remarks && (
                                <span className="ml-2 text-xs text-muted">
                                  ({mark.remarks})
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5">
                              <span className="text-sm font-medium text-text">
                                {mark.marksObtained} / {mark.maxMarks}
                              </span>
                              <Badge variant={getGradeBadgeVariant(examGrade.letter)}>
                                {examGrade.letter}
                              </Badge>
                            </div>
                          </div>
                          <ProgressBar value={examPct} showValue label="Score" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {/* Grade Guide Modal */}
        <Modal
          open={gradeModalOpen}
          onClose={() => setGradeModalOpen(false)}
          title="Institutional Grade Guide"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase text-muted">
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2 pr-3">Score Range</th>
                  <th className="py-2 pr-3">Points</th>
                  <th className="py-2">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {GRADE_GUIDE.map((row) => (
                  <tr key={row.letter}>
                    <td className="py-2.5 pr-3">
                      <Badge variant={getGradeBadgeVariant(row.letter)}>{row.letter}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-text">{row.range}</td>
                    <td className="py-2.5 pr-3 font-semibold text-primary">{row.points}</td>
                    <td className="py-2.5 text-muted">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      </div>

      {/* Print-only Report Card */}
      <section className="hidden print-only bg-white p-8 text-black">
        <div className="border-b-2 border-black pb-4 text-center">
          <h1 className="text-xl font-bold uppercase tracking-wide">
            Government College of Engineering and Leather Technology
          </h1>
          <p className="mt-1 text-sm font-medium">
            Provisional Academic Report Card &mdash; Student Management System
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
          <p>
            <strong>Name:</strong> {dashboard.student.name}
          </p>
          <p>
            <strong>Roll No:</strong> {dashboard.student.rollNo}
          </p>
          <p>
            <strong>Department:</strong>{' '}
            {department ? `${department.name} (${department.code})` : `Dept #${dashboard.student.departmentId}`}
          </p>
          <p>
            <strong>Semester / Batch:</strong> Sem {dashboard.student.semester} &bull; Batch{' '}
            {dashboard.student.batchYear}
          </p>
        </div>

        <table className="mt-6 w-full border-collapse border border-black text-left text-xs">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-black p-2">Code</th>
              <th className="border border-black p-2">Course Name</th>
              <th className="border border-black p-2">Assignment</th>
              <th className="border border-black p-2">Internal</th>
              <th className="border border-black p-2">Midterm</th>
              <th className="border border-black p-2">Final</th>
              <th className="border border-black p-2">Total</th>
              <th className="border border-black p-2">%</th>
              <th className="border border-black p-2">Grade</th>
            </tr>
          </thead>
          <tbody>
            {marksSummary.map((item) => {
              const findMark = (type: ExamType) => {
                const m = item.marks.find((rec) => rec.examType === type);
                return m ? `${m.marksObtained}/${m.maxMarks}` : 'Not published';
              };
              const grade = calculateGrade(item.percentage);
              return (
                <tr key={item.course.id}>
                  <td className="border border-black p-2 font-semibold">{item.course.code}</td>
                  <td className="border border-black p-2">{item.course.name}</td>
                  <td className="border border-black p-2">{findMark('ASSIGNMENT')}</td>
                  <td className="border border-black p-2">{findMark('INTERNAL')}</td>
                  <td className="border border-black p-2">{findMark('MIDTERM')}</td>
                  <td className="border border-black p-2">{findMark('FINAL')}</td>
                  <td className="border border-black p-2">
                    {item.totalObtained}/{item.totalMax}
                  </td>
                  <td className="border border-black p-2">{item.percentage}%</td>
                  <td className="border border-black p-2 font-bold">{grade.letter}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-6 flex items-center justify-between border-t border-black pt-4 text-sm">
          <div>
            <p>
              <strong>Overall Percentage:</strong> {summaryMetrics.overallPct}%
            </p>
            <p>
              <strong>Estimated CGPA:</strong> {dashboard.cgpaEstimate} / 10.0
            </p>
          </div>
          <p className="text-xs">Generated on {formatDate(new Date().toISOString())}</p>
        </div>
      </section>
    </>
  );
}

export default StudentResults;
