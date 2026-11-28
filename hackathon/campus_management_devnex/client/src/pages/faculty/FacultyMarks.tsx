import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardEdit,
  Download,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { useSelectedCourse } from '@/hooks/useSelectedCourse';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { calculateGrade, formatDateTime } from '@/lib/utils';
import type { ExamType, MarkEntryInput } from '@/types';

const EXAM_TABS: Array<{ value: ExamType; label: string }> = [
  { value: 'ASSIGNMENT', label: 'Assignment' },
  { value: 'INTERNAL', label: 'Internal' },
  { value: 'MIDTERM', label: 'Midterm' },
  { value: 'FINAL', label: 'Final' },
];

const DEFAULT_MAX_MARKS: Record<ExamType, number> = {
  ASSIGNMENT: 20,
  INTERNAL: 30,
  MIDTERM: 50,
  FINAL: 100,
};

interface DraftMarkRow {
  rawScore: string;
  remarks: string;
}

interface ParsedCsvMatch {
  rollNo: string;
  rawMarks: string;
  studentId?: number;
  studentName?: string;
  error?: string;
}

function getGradeBadgeVariant(letter: string): BadgeVariant {
  if (letter === 'O' || letter === 'A+' || letter === 'A') return 'success';
  if (letter === 'B+' || letter === 'B') return 'info';
  if (letter === 'C') return 'warning';
  return 'danger';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseScoreInput(
  raw: string,
  maxMarks: number
): { valid: boolean; numeric: number | null; isAbsent: boolean; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, numeric: null, isAbsent: false };
  }
  if (trimmed.toUpperCase() === 'AB') {
    return { valid: true, numeric: 0, isAbsent: true };
  }
  const num = Number(trimmed);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return { valid: false, numeric: null, isAbsent: false, error: 'Must be a number or AB' };
  }
  if (num < 0) {
    return { valid: false, numeric: null, isAbsent: false, error: 'Cannot be negative' };
  }
  if (num > maxMarks) {
    return { valid: false, numeric: null, isAbsent: false, error: `Exceeds max (${maxMarks})` };
  }
  return { valid: true, numeric: num, isAbsent: false };
}

function MarksSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

/**
 * Spreadsheet-like marks entry page with grid keyboard navigation, live validation,
 * live distribution analytics, CSV import/export, and student preview.
 */
export function FacultyMarks() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const facultyId = session?.profileId ?? 0;

  const examParam = searchParams.get('exam')?.toUpperCase();
  const examType: ExamType =
    examParam === 'ASSIGNMENT' ||
    examParam === 'INTERNAL' ||
    examParam === 'MIDTERM' ||
    examParam === 'FINAL'
      ? examParam
      : 'ASSIGNMENT';

  const [maxMarks, setMaxMarks] = useState<number>(DEFAULT_MAX_MARKS[examType]);
  const [draftRows, setDraftRows] = useState<Record<number, DraftMarkRow>>({});
  const [fillZeroOpen, setFillZeroOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<
    { type: 'course'; courseId: number } | { type: 'exam'; exam: ExamType } | null
  >(null);
  const [importPreview, setImportPreview] = useState<ParsedCsvMatch[] | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const loadedKeyRef = useRef<string>('');
  const scoreInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const remarkInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const coursesQuery = useQuery({
    queryKey: ['faculty', 'courses', facultyId],
    queryFn: () => api.getFacultyCourses(facultyId),
    enabled: facultyId > 0,
  });

  const courses = coursesQuery.data ?? [];
  const { selectedCourseId, selectedCourse, setSelectedCourseId } = useSelectedCourse(courses);

  const studentsQuery = useQuery({
    queryKey: ['course', 'students', selectedCourseId],
    queryFn: () => api.getCourseStudents(selectedCourseId),
    enabled: selectedCourseId > 0,
  });

  const marksQuery = useQuery({
    queryKey: ['course', 'marks', selectedCourseId, examType],
    queryFn: () => api.getCourseMarks(selectedCourseId, examType),
    enabled: selectedCourseId > 0,
  });

  const metaQuery = useQuery({
    queryKey: ['course', 'marks-meta', selectedCourseId, examType],
    queryFn: () => api.getCourseMarksMeta(selectedCourseId, examType),
    enabled: selectedCourseId > 0,
  });

  const students = studentsQuery.data ?? [];
  const savedMarks = marksQuery.data ?? [];

  const baselineState = useMemo(() => {
    const savedMax = savedMarks[0]?.maxMarks ?? DEFAULT_MAX_MARKS[examType];
    const rows: Record<number, DraftMarkRow> = {};
    for (const student of students) {
      const rec = savedMarks.find((m) => m.studentId === student.id);
      rows[student.id] = {
        rawScore: rec ? String(rec.marksObtained) : '',
        remarks: rec?.remarks ?? '',
      };
    }
    return { savedMax, rows };
  }, [students, savedMarks, examType]);

  // Initialize local spreadsheet state only when course/exam changes and queries settle
  useEffect(() => {
    if (selectedCourseId <= 0 || !studentsQuery.isSuccess || !marksQuery.isSuccess) {
      return;
    }
    const key = `${selectedCourseId}:${examType}`;
    if (loadedKeyRef.current !== key) {
      loadedKeyRef.current = key;
      setMaxMarks(baselineState.savedMax);
      setDraftRows(baselineState.rows);
    }
  }, [
    selectedCourseId,
    examType,
    studentsQuery.isSuccess,
    marksQuery.isSuccess,
    baselineState,
  ]);

  const isDirty = useMemo(() => {
    if (students.length === 0) return false;
    if (maxMarks !== baselineState.savedMax) return true;
    return students.some((s) => {
      const cur = draftRows[s.id] ?? { rawScore: '', remarks: '' };
      const base = baselineState.rows[s.id] ?? { rawScore: '', remarks: '' };
      return cur.rawScore !== base.rawScore || cur.remarks !== base.remarks;
    });
  }, [students, draftRows, maxMarks, baselineState]);

  useUnsavedChanges(isDirty);

  const rowEvaluations = useMemo(() => {
    return students.map((student) => {
      const row = draftRows[student.id] ?? { rawScore: '', remarks: '' };
      const parsed = parseScoreInput(row.rawScore, maxMarks);
      const pct =
        parsed.valid && parsed.numeric !== null && maxMarks > 0
          ? Math.round((parsed.numeric / maxMarks) * 1000) / 10
          : null;
      return {
        student,
        row,
        parsed,
        pct,
        grade: pct !== null ? calculateGrade(pct) : null,
      };
    });
  }, [students, draftRows, maxMarks]);

  const hasInvalidMax = maxMarks <= 0 || Number.isNaN(maxMarks);
  const invalidRows = rowEvaluations.filter((r) => !r.parsed.valid);
  const emptyCount = rowEvaluations.filter((r) => r.parsed.numeric === null && r.parsed.valid).length;
  const hasErrors = hasInvalidMax || invalidRows.length > 0;

  // Debounce chart updates slightly while typing
  const debouncedEvaluations = useDebounce(rowEvaluations, 150);

  const stats = useMemo(() => {
    const validScored = debouncedEvaluations.filter(
      (r) => r.parsed.valid && r.parsed.numeric !== null && r.pct !== null
    );
    const totalStudents = students.length;
    const enteredCount = validScored.length;

    if (enteredCount === 0) {
      return {
        enteredCount: 0,
        totalStudents,
        average: 0,
        highest: null as { name: string; score: number } | null,
        lowest: null as { name: string; score: number } | null,
        passPct: 0,
        distribution: [
          { range: '0-39', count: 0, color: '#f87171' },
          { range: '40-59', count: 0, color: '#fbbf24' },
          { range: '60-79', count: 0, color: '#4fc3f2' },
          { range: '80-100', count: 0, color: '#34d399' },
        ],
      };
    }

    const sorted = [...validScored].sort(
      (a, b) => (b.parsed.numeric ?? 0) - (a.parsed.numeric ?? 0)
    );
    const sum = validScored.reduce((acc, r) => acc + (r.parsed.numeric ?? 0), 0);
    const passCount = validScored.filter((r) => (r.pct ?? 0) >= 40).length;

    const buckets = [
      { range: '0-39', min: 0, max: 39.999, count: 0, color: '#f87171' },
      { range: '40-59', min: 40, max: 59.999, count: 0, color: '#fbbf24' },
      { range: '60-79', min: 60, max: 79.999, count: 0, color: '#4fc3f2' },
      { range: '80-100', min: 80, max: 100.001, count: 0, color: '#34d399' },
    ];

    for (const r of validScored) {
      const pct = r.pct ?? 0;
      const b = buckets.find((item) => pct >= item.min && pct <= item.max);
      if (b) b.count += 1;
    }

    return {
      enteredCount,
      totalStudents,
      average: Math.round((sum / enteredCount) * 10) / 10,
      highest: {
        name: sorted[0].student.name,
        score: sorted[0].parsed.numeric ?? 0,
      },
      lowest: {
        name: sorted[sorted.length - 1].student.name,
        score: sorted[sorted.length - 1].parsed.numeric ?? 0,
      },
      passPct: Math.round((passCount / enteredCount) * 1000) / 10,
      distribution: buckets.map(({ range, count, color }) => ({ range, count, color })),
    };
  }, [debouncedEvaluations, students.length]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const entries: MarkEntryInput[] = [];
      for (const item of rowEvaluations) {
        if (!item.parsed.valid || item.parsed.numeric === null) continue;
        entries.push({
          studentId: item.student.id,
          marksObtained: item.parsed.numeric,
          remarks: item.parsed.isAbsent
            ? item.row.remarks.trim() || 'Absent'
            : item.row.remarks.trim() || undefined,
        });
      }
      return api.saveCourseMarks(selectedCourseId, examType, maxMarks, entries);
    },
    onSuccess: async () => {
      loadedKeyRef.current = `${selectedCourseId}:${examType}`;
      setJustSaved(true);
      showToast({
        message: `${examType} marks saved for ${selectedCourse?.code ?? 'course'}`,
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
        message: err instanceof Error ? err.message : 'Failed to save marks',
        variant: 'danger',
      });
    },
  });

  const setExamParam = (nextExam: ExamType) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('exam', nextExam);
        return next;
      },
      { replace: true }
    );
  };

  const requestCourseSwitch = (courseId: number) => {
    if (courseId === selectedCourseId) return;
    if (isDirty) {
      setPendingSwitch({ type: 'course', courseId });
      return;
    }
    loadedKeyRef.current = '';
    setJustSaved(false);
    setSelectedCourseId(courseId);
  };

  const requestExamSwitch = (nextExam: ExamType) => {
    if (nextExam === examType) return;
    if (isDirty) {
      setPendingSwitch({ type: 'exam', exam: nextExam });
      return;
    }
    loadedKeyRef.current = '';
    setJustSaved(false);
    setExamParam(nextExam);
  };

  const applyPendingSwitch = () => {
    if (!pendingSwitch) return;
    loadedKeyRef.current = '';
    setJustSaved(false);
    if (pendingSwitch.type === 'course') {
      setSelectedCourseId(pendingSwitch.courseId);
    } else {
      setExamParam(pendingSwitch.exam);
    }
    setPendingSwitch(null);
  };

  const handleScoreKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    isRemarkField = false
  ) => {
    if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIdx = Math.min(students.length - 1, rowIndex + 1);
      const target = isRemarkField
        ? remarkInputRefs.current[nextIdx]
        : scoreInputRefs.current[nextIdx];
      target?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIdx = Math.max(0, rowIndex - 1);
      const target = isRemarkField
        ? remarkInputRefs.current[prevIdx]
        : scoreInputRefs.current[prevIdx];
      target?.focus();
    }
  };

  const handleFillEmptyWithZero = () => {
    setDraftRows((prev) => {
      const next = { ...prev };
      for (const s of students) {
        const cur = next[s.id] ?? { rawScore: '', remarks: '' };
        if (!cur.rawScore.trim()) {
          next[s.id] = { ...cur, rawScore: '0' };
        }
      }
      return next;
    });
    setFillZeroOpen(false);
  };

  const handleClearAll = () => {
    const empty: Record<number, DraftMarkRow> = {};
    for (const s of students) {
      empty[s.id] = { rawScore: '', remarks: '' };
    }
    setDraftRows(empty);
    setClearAllOpen(false);
  };

  const handleExportCsv = () => {
    if (!selectedCourse) return;
    const rows = rowEvaluations.map((r) => ({
      rollNo: r.student.rollNo,
      name: r.student.name,
      marks: r.row.rawScore,
      maxMarks,
      percentage: r.pct ?? '',
      grade: r.grade?.letter ?? '',
      remarks: r.row.remarks,
    }));
    downloadCsv(`${selectedCourse.code}-${examType}-marks.csv`, rows);
  };

  const handleImportFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      showToast({
        message: 'CSV must include a header row (rollNo,marks) and at least one data row',
        variant: 'danger',
      });
      return;
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const rollIdx = headers.findIndex((h) => h === 'rollno' || h === 'roll no');
    const marksIdx = headers.findIndex((h) => h === 'marks' || h === 'marksobtained');

    if (rollIdx === -1 || marksIdx === -1) {
      showToast({
        message: 'CSV header must contain "rollNo" and "marks" columns',
        variant: 'danger',
      });
      return;
    }

    const byRoll = new Map(students.map((s) => [s.rollNo.toUpperCase(), s]));
    const parsed: ParsedCsvMatch[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = parseCsvLine(lines[i]);
      const roll = (cells[rollIdx] ?? '').toUpperCase();
      const rawMarks = cells[marksIdx] ?? '';
      if (!roll) continue;

      const matched = byRoll.get(roll);
      const check = parseScoreInput(rawMarks, maxMarks);

      parsed.push({
        rollNo: roll,
        rawMarks,
        studentId: matched?.id,
        studentName: matched?.name,
        error: !matched
          ? 'Roll number not in this course'
          : !check.valid
            ? check.error
            : undefined,
      });
    }

    setImportPreview(parsed);
  };

  const applyCsvImport = () => {
    if (!importPreview) return;
    setDraftRows((prev) => {
      const next = { ...prev };
      for (const row of importPreview) {
        if (row.studentId && !row.error) {
          const existing = next[row.studentId] ?? { rawScore: '', remarks: '' };
          next[row.studentId] = { ...existing, rawScore: row.rawMarks };
        }
      }
      return next;
    });
    const appliedCount = importPreview.filter((r) => r.studentId && !r.error).length;
    setImportPreview(null);
    showToast({
      message: `Imported marks for ${appliedCount} students`,
      variant: 'success',
    });
  };

  if (coursesQuery.isLoading) {
    return <MarksSkeleton />;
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
        icon={<ClipboardEdit className="h-6 w-6" />}
        title="No courses assigned"
        description="You need an assigned course before entering exam marks."
      />
    );
  }

  const enteredToSaveCount = rowEvaluations.filter(
    (r) => r.parsed.valid && r.parsed.numeric !== null
  ).length;

  return (
    <div className="space-y-6 pb-20 lg:pb-6">
      {/* Controls Card */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label="Course"
              value={String(selectedCourseId)}
              onChange={(e) => requestCourseSwitch(Number(e.target.value))}
              options={courses.map((c) => ({
                value: String(c.id),
                label: `${c.code} — ${c.name}`,
              }))}
            />

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-muted">Exam Type</span>
              <Tabs
                ariaLabel="Exam type selector"
                options={EXAM_TABS}
                value={examType}
                onChange={requestExamSwitch}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="max-marks-input" className="block text-xs font-medium text-muted">
                Maximum marks
              </label>
              <input
                id="max-marks-input"
                type="number"
                min={1}
                step={1}
                value={Number.isNaN(maxMarks) ? '' : maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className={cn(
                  'w-full rounded-xl border bg-panel-light/85 px-3.5 py-2.5 text-sm text-text focus:outline-none focus:ring-2',
                  hasInvalidMax
                    ? 'border-danger focus:ring-danger/40'
                    : 'border-white/15 focus:border-primary focus:ring-primary/40'
                )}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-muted">
          <span>
            Rule: Enter <strong className="text-text">0 to {maxMarks}</strong>, leave blank if
            ungraded ({emptyCount} empty), or type <strong className="text-text">AB</strong> for
            absent (saved as 0).
          </span>
          {metaQuery.data && (
            <span>
              Last saved by <strong className="text-text">{metaQuery.data.lastUpdatedBy}</strong>{' '}
              on {formatDateTime(metaQuery.data.lastUpdatedAt)}
            </span>
          )}
        </div>
      </Card>

      {/* Warning if changing maxMarks invalidated existing entries */}
      {invalidRows.length > 0 && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-danger/50 bg-danger/15 px-4 py-3 text-xs font-medium text-danger"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {invalidRows.length}{' '}
            {invalidRows.length === 1 ? 'entry is' : 'entries are'} invalid for max marks{' '}
            {maxMarks}. Fix highlighted rows before saving.
          </span>
        </div>
      )}

      {/* Unsaved changes banner */}
      {isDirty && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/45 bg-warning/15 px-4 py-3 text-xs font-medium text-warning"
        >
          <span>
            You have unsaved marks changes for {selectedCourse?.code} ({examType}).
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMaxMarks(baselineState.savedMax);
              setDraftRows(baselineState.rows);
            }}
          >
            Discard changes
          </Button>
        </div>
      )}

      {/* Live Statistics + Distribution Chart */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Live class statistics" subtitle="Updates as you type">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-white/10 bg-panel-light/40 p-3">
              <p className="text-xs text-muted">Entered</p>
              <p className="mt-1 text-lg font-bold text-primary">
                {stats.enteredCount} / {stats.totalStudents}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-panel-light/40 p-3">
              <p className="text-xs text-muted">Average</p>
              <p className="mt-1 text-lg font-bold text-text">
                {stats.average} / {maxMarks}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-panel-light/40 p-3">
              <p className="text-xs text-muted">Highest</p>
              <p className="mt-1 text-sm font-bold text-success">
                {stats.highest ? `${stats.highest.score}` : '—'}
              </p>
              <p className="truncate text-[11px] text-muted">{stats.highest?.name ?? 'N/A'}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-panel-light/40 p-3">
              <p className="text-xs text-muted">Lowest</p>
              <p className="mt-1 text-sm font-bold text-danger">
                {stats.lowest ? `${stats.lowest.score}` : '—'}
              </p>
              <p className="truncate text-[11px] text-muted">{stats.lowest?.name ?? 'N/A'}</p>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-white/10 bg-panel-light/40 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Pass rate (&ge;40%)</span>
              <span className="font-bold text-text">{stats.passPct}%</span>
            </div>
            <ProgressBar value={stats.passPct} showValue={false} className="mt-2" />
          </div>
        </Card>

        <Card
          title="Score distribution"
          subtitle="Percentage bands across entered marks"
          className="lg:col-span-2"
        >
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.distribution}
                margin={{ top: 10, right: 16, left: -16, bottom: 4 }}
              >
                <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="range" stroke="#9aa0c7" fontSize={12} unit="%" />
                <YAxis allowDecimals={false} stroke="#9aa0c7" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0e0f2e',
                    borderColor: 'rgba(79,195,242,0.4)',
                    borderRadius: '12px',
                    color: '#ffffff',
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {stats.distribution.map((entry) => (
                    <Cell key={entry.range} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="sr-only">
            Marks distribution:{' '}
            {stats.distribution.map((d) => `${d.range}%: ${d.count}`).join(', ')}.
          </p>
        </Card>
      </div>

      {/* Marks Spreadsheet Card */}
      <Card
        title="Marks entry grid"
        subtitle="Use Enter / ArrowUp / ArrowDown to move across rows"
        action={
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportFileChange}
              className="hidden"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="h-3.5 w-3.5" />}
            >
              Import CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Export CSV
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFillZeroOpen(true)}
            >
              Fill empty with 0
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setClearAllOpen(true)}
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Clear all
            </Button>
          </div>
        }
      >
        {studentsQuery.isLoading || marksQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : studentsQuery.isError || marksQuery.isError ? (
          <div className="py-6 text-center">
            <p className="text-sm text-danger">
              {studentsQuery.error instanceof Error
                ? studentsQuery.error.message
                : marksQuery.error instanceof Error
                  ? marksQuery.error.message
                  : 'Failed to load marks'}
            </p>
            <Button
              variant="primary"
              size="sm"
              className="mt-3"
              onClick={() => {
                studentsQuery.refetch();
                marksQuery.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : rowEvaluations.length === 0 ? (
          <EmptyState
            icon={<Award className="h-5 w-5" />}
            title="No enrolled students"
            description="No students are enrolled in this course yet."
          />
        ) : (
          <>
            {/* Desktop spreadsheet table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-muted">
                    <th className="py-3 pr-3">Roll No</th>
                    <th className="py-3 pr-3">Student</th>
                    <th className="py-3 pr-3">Marks (/ {maxMarks})</th>
                    <th className="py-3 pr-3">%</th>
                    <th className="py-3 pr-3">Grade</th>
                    <th className="py-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rowEvaluations.map((item, idx) => (
                    <tr key={item.student.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-mono text-xs text-primary">
                        {item.student.rollNo}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-text">
                        {item.student.name}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="w-32">
                          <input
                            ref={(el) => {
                              scoreInputRefs.current[idx] = el;
                            }}
                            type="text"
                            aria-label={`Marks for ${item.student.name}`}
                            value={item.row.rawScore}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) => handleScoreKeyDown(e, idx, false)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftRows((prev) => ({
                                ...prev,
                                [item.student.id]: {
                                  ...(prev[item.student.id] ?? { rawScore: '', remarks: '' }),
                                  rawScore: val,
                                },
                              }));
                            }}
                            placeholder="—"
                            className={cn(
                              'w-full rounded-lg border bg-panel-light/85 px-2.5 py-1.5 text-sm text-text focus:outline-none focus:ring-2',
                              !item.parsed.valid
                                ? 'border-danger focus:ring-danger/40'
                                : 'border-white/15 focus:border-primary focus:ring-primary/40'
                            )}
                          />
                          {item.parsed.error && (
                            <p className="mt-1 text-[11px] text-danger">
                              {item.parsed.error}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-muted">
                        {item.pct !== null ? `${item.pct}%` : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {item.grade ? (
                          <Badge variant={getGradeBadgeVariant(item.grade.letter)}>
                            {item.grade.letter}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                      <td className="py-2.5">
                        <input
                          ref={(el) => {
                            remarkInputRefs.current[idx] = el;
                          }}
                          type="text"
                          aria-label={`Remarks for ${item.student.name}`}
                          value={item.row.remarks}
                          onFocus={(e) => e.currentTarget.select()}
                          onKeyDown={(e) => handleScoreKeyDown(e, idx, true)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftRows((prev) => ({
                              ...prev,
                              [item.student.id]: {
                                ...(prev[item.student.id] ?? { rawScore: '', remarks: '' }),
                                remarks: val,
                              },
                            }));
                          }}
                          placeholder="Optional note"
                          className="w-full min-w-[150px] rounded-lg border border-white/10 bg-panel-light/60 px-2.5 py-1.5 text-xs text-text placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <div className="space-y-3 md:hidden">
              {rowEvaluations.map((item) => (
                <div
                  key={item.student.id}
                  className="rounded-xl border border-white/10 bg-panel-light/50 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-primary">
                        {item.student.rollNo}
                      </span>
                      <p className="text-sm font-semibold text-text">{item.student.name}</p>
                    </div>
                    {item.grade && (
                      <Badge variant={getGradeBadgeVariant(item.grade.letter)}>
                        {item.pct}% ({item.grade.letter})
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <input
                        type="text"
                        aria-label={`Marks for ${item.student.name}`}
                        value={item.row.rawScore}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftRows((prev) => ({
                            ...prev,
                            [item.student.id]: {
                              ...(prev[item.student.id] ?? { rawScore: '', remarks: '' }),
                              rawScore: val,
                            },
                          }));
                        }}
                        placeholder={`0-${maxMarks} / AB`}
                        className={cn(
                          'w-full rounded-lg border bg-panel-light/85 px-2.5 py-1.5 text-sm text-text focus:outline-none focus:ring-2',
                          !item.parsed.valid
                            ? 'border-danger focus:ring-danger/40'
                            : 'border-white/15 focus:border-primary focus:ring-primary/40'
                        )}
                      />
                      {item.parsed.error && (
                        <p className="mt-1 text-[11px] text-danger">{item.parsed.error}</p>
                      )}
                    </div>
                    <input
                      type="text"
                      aria-label={`Remarks for ${item.student.name}`}
                      value={item.row.remarks}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftRows((prev) => ({
                          ...prev,
                          [item.student.id]: {
                            ...(prev[item.student.id] ?? { rawScore: '', remarks: '' }),
                            remarks: val,
                          },
                        }));
                      }}
                      placeholder="Remarks"
                      className="w-full rounded-lg border border-white/10 bg-panel-light/60 px-2.5 py-1.5 text-xs text-text focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Save Footer */}
            <div className="mt-6 hidden items-center justify-between border-t border-white/10 pt-4 lg:flex">
              <span aria-live="polite" className="text-xs text-muted">
                {enteredToSaveCount} graded &bull; {emptyCount} ungraded
              </span>
              <Button
                variant="primary"
                disabled={hasErrors || enteredToSaveCount === 0}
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
                {justSaved ? 'Marks Saved!' : 'Save Marks'}
              </Button>
            </div>
          </>
        )}
      </Card>

      {/* Preview: what students see (shown after saving) */}
      {justSaved && (
        <Card
          title="Preview: what students see"
          subtitle={`Sample ${examType} result rows visible in the Student Results view`}
        >
          <div className="space-y-3">
            {rowEvaluations
              .filter((r) => r.parsed.valid && r.parsed.numeric !== null && r.pct !== null)
              .slice(0, 3)
              .map((item) => (
                <div
                  key={item.student.id}
                  className="rounded-xl border border-white/10 bg-panel-light/40 p-3.5"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-text">
                        {item.student.name}
                      </span>
                      <span className="ml-2 font-mono text-xs text-primary">
                        {item.student.rollNo}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text">
                        {item.parsed.numeric} / {maxMarks}
                      </span>
                      {item.grade && (
                        <Badge variant={getGradeBadgeVariant(item.grade.letter)}>
                          {item.grade.letter}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <ProgressBar value={item.pct ?? 0} label={examType} />
                </div>
              ))}
          </div>
        </Card>
      )}

      {/* Mobile sticky save bar */}
      <div className="glass fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 lg:hidden">
        <span className="text-xs text-muted">{enteredToSaveCount} graded</span>
        <Button
          variant="primary"
          size="sm"
          disabled={hasErrors || enteredToSaveCount === 0}
          loading={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
          leftIcon={<Save className="h-4 w-4" />}
        >
          Save Marks
        </Button>
      </div>

      {/* Confirm dialogs */}
      <ConfirmDialog
        open={fillZeroOpen}
        title="Fill empty entries with 0?"
        message={`This will assign 0 to all ${emptyCount} ungraded students.`}
        confirmLabel="Fill with 0"
        onConfirm={handleFillEmptyWithZero}
        onCancel={() => setFillZeroOpen(false)}
      />

      <ConfirmDialog
        open={clearAllOpen}
        title="Clear all marks in editor?"
        message="This clears every score and remark in the current form (until saved)."
        confirmLabel="Clear all"
        danger
        onConfirm={handleClearAll}
        onCancel={() => setClearAllOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingSwitch)}
        title="Discard unsaved changes?"
        message="You have unsaved marks changes. Switching now will discard them."
        confirmLabel="Discard changes"
        danger
        onConfirm={applyPendingSwitch}
        onCancel={() => setPendingSwitch(null)}
      />

      {/* CSV Import Preview Modal */}
      <Modal
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title="CSV Import Preview"
        className="max-w-2xl"
      >
        {importPreview && (
          <div className="space-y-4">
            <p className="text-xs text-muted">
              Matched:{' '}
              <strong className="text-success">
                {importPreview.filter((r) => r.studentId && !r.error).length}
              </strong>{' '}
              &bull; Unmatched / Invalid:{' '}
              <strong className="text-danger">
                {importPreview.filter((r) => !r.studentId || Boolean(r.error)).length}
              </strong>
            </p>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-panel-light text-muted">
                  <tr>
                    <th className="p-2.5">Roll No</th>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Marks</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {importPreview.map((row, idx) => (
                    <tr key={`${row.rollNo}-${idx}`}>
                      <td className="p-2.5 font-mono text-primary">{row.rollNo}</td>
                      <td className="p-2.5 text-text">{row.studentName ?? '—'}</td>
                      <td className="p-2.5 text-text">{row.rawMarks}</td>
                      <td className="p-2.5">
                        {row.error ? (
                          <span className="text-danger">{row.error}</span>
                        ) : (
                          <span className="text-success">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="ghost" size="sm" onClick={() => setImportPreview(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={
                  importPreview.filter((r) => r.studentId && !r.error).length === 0
                }
                onClick={applyCsvImport}
              >
                Apply valid rows
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default FacultyMarks;
