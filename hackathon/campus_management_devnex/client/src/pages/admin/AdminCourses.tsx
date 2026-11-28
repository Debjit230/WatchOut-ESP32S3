import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Download,
  Edit3,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '@/api';
import { ConfirmDelete } from '@/components/admin/ConfirmDelete';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useZodForm } from '@/hooks/useZodForm';
import { downloadCsv, type CsvRow } from '@/lib/csv';
import { getAttendanceColor } from '@/lib/utils';
import { courseFormSchema, type CourseFormValues } from '@/lib/validators';
import type { CascadeCounts, Course, Department, FacultyProfile, StudentProfile } from '@/types';

const UNASSIGNED_VALUE = 'UNASSIGNED';

function setsEqual(a: Set<number>, b: Set<number>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

/**
 * Admin course catalog manager with faculty assignment, inline quick assign,
 * dual-pane / mobile-tabbed student enrollment modal, bulk enroll, CSV export,
 * and cascade-aware deletion.
 */
export function AdminCourses() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFacultyFilter =
    searchParams.get('filter') === 'unassigned' ? UNASSIGNED_VALUE : 'ALL';

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [facultyFilter, setFacultyFilter] = useState<string>(initialFacultyFilter);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [showAllDeptFaculty, setShowAllDeptFaculty] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [managingCourse, setManagingCourse] = useState<Course | null>(null);
  const [mobileEnrollTab, setMobileEnrollTab] = useState<'enrolled' | 'available'>('enrolled');
  const [enrolledSearch, setEnrolledSearch] = useState('');
  const [availableSearch, setAvailableSearch] = useState('');
  const [availableDeptFilter, setAvailableDeptFilter] = useState('ALL');
  const [availableSemFilter, setAvailableSemFilter] = useState('ALL');
  const [stagedIds, setStagedIds] = useState<Set<number>>(new Set());
  const [baselineIds, setBaselineIds] = useState<Set<number>>(new Set());
  const [confirmDiscardEnrollOpen, setConfirmDiscardEnrollOpen] = useState(false);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleteCascades, setDeleteCascades] = useState<CascadeCounts | null>(null);

  useEffect(() => {
    if (searchParams.get('filter') === 'unassigned') {
      setFacultyFilter(UNASSIGNED_VALUE);
    }
  }, [searchParams]);

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses'],
    queryFn: () => api.listCourses(),
  });

  const departmentsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: () => api.listDepartments(),
  });

  const facultyQuery = useQuery({
    queryKey: ['admin', 'faculty'],
    queryFn: () => api.listFaculty(),
  });

  const studentsQuery = useQuery({
    queryKey: ['admin', 'students'],
    queryFn: () => api.listStudents(),
  });

  const enrollmentsQuery = useQuery({
    queryKey: ['admin', 'course-enrollments', managingCourse?.id],
    queryFn: () => api.getCourseEnrollments(managingCourse!.id),
    enabled: Boolean(managingCourse),
  });

  useEffect(() => {
    if (managingCourse && enrollmentsQuery.data) {
      const ids = new Set(enrollmentsQuery.data.map((s) => s.id));
      setStagedIds(new Set(ids));
      setBaselineIds(new Set(ids));
    }
  }, [managingCourse, enrollmentsQuery.data]);

  const deptById = useMemo(() => {
    const map = new Map<number, Department>();
    for (const d of departmentsQuery.data ?? []) {
      map.set(d.id, d);
    }
    return map;
  }, [departmentsQuery.data]);

  const facultyById = useMemo(() => {
    const map = new Map<number, FacultyProfile>();
    for (const f of facultyQuery.data ?? []) {
      map.set(f.id, f);
    }
    return map;
  }, [facultyQuery.data]);

  const invalidateRelated = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
    void queryClient.invalidateQueries({ queryKey: ['faculty'] });
    void queryClient.invalidateQueries({ queryKey: ['student'] });
    void queryClient.invalidateQueries({ queryKey: ['course'] });
  };

  const defaultDeptId = departmentsQuery.data?.[0]?.id ?? 1;

  const emptyFormValues = useMemo<CourseFormValues>(
    () => ({
      code: '',
      name: '',
      credits: 4,
      semester: 1,
      departmentId: defaultDeptId,
      facultyId: '',
    }),
    [defaultDeptId]
  );

  const saveMutation = useMutation({
    mutationFn: async (values: CourseFormValues) => {
      const parsedFacultyId =
        values.facultyId && values.facultyId !== '' ? Number(values.facultyId) : undefined;

      if (editingCourse) {
        return api.updateCourse(editingCourse.id, {
          code: values.code.toUpperCase().trim(),
          name: values.name.trim(),
          credits: Number(values.credits),
          semester: Number(values.semester),
          departmentId: Number(values.departmentId),
          facultyId: parsedFacultyId,
        });
      }

      return api.createCourse({
        code: values.code.toUpperCase().trim(),
        name: values.name.trim(),
        credits: Number(values.credits),
        semester: Number(values.semester),
        departmentId: Number(values.departmentId),
        facultyId: parsedFacultyId,
      });
    },
    onSuccess: (saved) => {
      invalidateRelated();
      setDrawerOpen(false);
      setEditingCourse(null);
      setServerError(null);
      showToast({
        message: editingCourse ? `Updated ${saved.code}` : `Created course ${saved.code}`,
        variant: 'success',
      });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Unable to save course';
      setServerError(msg);
      if (msg.toLowerCase().includes('code')) {
        form.setFieldError('code', msg);
      }
      showToast({ message: msg, variant: 'danger' });
    },
  });

  const form = useZodForm<CourseFormValues>({
    schema: courseFormSchema,
    initialValues: emptyFormValues,
    onSubmit: async (values) => {
      setServerError(null);
      await saveMutation.mutateAsync(values);
    },
  });

  const saveEnrollmentsMutation = useMutation({
    mutationFn: async ({ courseId, ids }: { courseId: number; ids: number[] }) => {
      await api.setCourseEnrollments(courseId, ids);
    },
    onSuccess: () => {
      invalidateRelated();
      setManagingCourse(null);
      showToast({ message: 'Course enrollments updated', variant: 'success' });
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to update enrollments',
        variant: 'danger',
      });
    },
  });

  const bulkEnrollMutation = useMutation({
    mutationFn: async ({
      courseId,
      departmentId,
      semester,
    }: {
      courseId: number;
      departmentId?: number;
      semester?: number;
    }) => {
      return api.bulkEnroll(courseId, { departmentId, semester });
    },
    onSuccess: async (result) => {
      setConfirmBulkOpen(false);
      invalidateRelated();
      if (managingCourse) {
        const refreshed = await api.getCourseEnrollments(managingCourse.id);
        const refreshedIds = new Set(refreshed.map((s) => s.id));
        setStagedIds(new Set(refreshedIds));
        setBaselineIds(new Set(refreshedIds));
      }
      showToast({
        message:
          result.added > 0
            ? `Enrolled ${result.added} matching student${result.added === 1 ? '' : 's'}`
            : 'All matching students are already enrolled',
        variant: result.added > 0 ? 'success' : 'info',
      });
    },
    onError: (err) => {
      setConfirmBulkOpen(false);
      showToast({
        message: err instanceof Error ? err.message : 'Bulk enrollment failed',
        variant: 'danger',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (courseId: number) => api.deleteCourse(courseId),
    onSuccess: () => {
      invalidateRelated();
      const deletedCode = deleteTarget?.code ?? 'Course';
      setDeleteTarget(null);
      setDeleteCascades(null);
      showToast({ message: `${deletedCode} deleted`, variant: 'success' });
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Delete failed',
        variant: 'danger',
      });
    },
  });

  const openAddDrawer = () => {
    setEditingCourse(null);
    setServerError(null);
    setShowAllDeptFaculty(false);
    form.reset(emptyFormValues);
    setDrawerOpen(true);
  };

  const openEditDrawer = (course: Course, forceShowAll = false) => {
    setEditingCourse(course);
    setServerError(null);
    const matchesDept =
      !course.facultyId ||
      facultyById.get(course.facultyId)?.departmentId === course.departmentId;
    setShowAllDeptFaculty(forceShowAll || !matchesDept);
    form.reset({
      code: course.code,
      name: course.name,
      credits: course.credits,
      semester: course.semester,
      departmentId: course.departmentId,
      facultyId: course.facultyId ? String(course.facultyId) : '',
    });
    setDrawerOpen(true);
  };

  const openManageStudents = (course: Course) => {
    setManagingCourse(course);
    setMobileEnrollTab('enrolled');
    setEnrolledSearch('');
    setAvailableSearch('');
    setAvailableDeptFilter(String(course.departmentId));
    setAvailableSemFilter(String(course.semester));
    setStagedIds(new Set());
    setBaselineIds(new Set());
  };

  const openDeleteModal = async (course: Course) => {
    setDeleteTarget(course);
    setDeleteCascades(null);
    try {
      const counts = await api.getCascadeCounts('course', course.id);
      setDeleteCascades(counts);
    } catch {
      setDeleteCascades(null);
    }
  };

  const handleFacultyFilterChange = (val: string) => {
    setFacultyFilter(val);
    const nextParams = new URLSearchParams(searchParams);
    if (val === UNASSIGNED_VALUE) {
      nextParams.set('filter', 'unassigned');
    } else {
      nextParams.delete('filter');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const filteredCourses = useMemo(() => {
    const list = coursesQuery.data ?? [];
    const q = searchQuery.trim().toLowerCase();

    return list.filter((course) => {
      if (deptFilter !== 'ALL' && String(course.departmentId) !== deptFilter) return false;
      if (semesterFilter !== 'ALL' && String(course.semester) !== semesterFilter) return false;
      if (facultyFilter === UNASSIGNED_VALUE && course.facultyId != null) return false;
      if (
        facultyFilter !== 'ALL' &&
        facultyFilter !== UNASSIGNED_VALUE &&
        String(course.facultyId ?? '') !== facultyFilter
      ) {
        return false;
      }

      if (q) {
        const deptCode = deptById.get(course.departmentId)?.code ?? '';
        const facName = course.facultyId ? (facultyById.get(course.facultyId)?.name ?? '') : '';
        const hay = `${course.code} ${course.name} ${deptCode} ${facName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [coursesQuery.data, deptFilter, semesterFilter, facultyFilter, searchQuery, deptById, facultyById]);

  const drawerFacultyOptions = useMemo(() => {
    const list = (facultyQuery.data ?? []).filter((f) => f.isActive !== false);
    const filtered = showAllDeptFaculty
      ? list
      : list.filter((f) => Number(f.departmentId) === Number(form.values.departmentId));

    return [
      { value: '', label: 'Unassigned (assign later)' },
      ...filtered.map((f) => {
        const deptCode = deptById.get(f.departmentId)?.code ?? `Dept ${f.departmentId}`;
        return {
          value: String(f.id),
          label: showAllDeptFaculty ? `${f.name} (${deptCode})` : `${f.name} (${f.designation})`,
        };
      }),
    ];
  }, [facultyQuery.data, showAllDeptFaculty, form.values.departmentId, deptById]);

  const enrollDirty = !setsEqual(stagedIds, baselineIds);

  const attemptCloseEnrollmentModal = () => {
    if (enrollDirty) {
      setConfirmDiscardEnrollOpen(true);
    } else {
      setManagingCourse(null);
    }
  };

  const { enrolledStudents, availableStudents } = useMemo(() => {
    const allStudents = studentsQuery.data ?? [];
    const eQuery = enrolledSearch.trim().toLowerCase();
    const aQuery = availableSearch.trim().toLowerCase();

    const enrolled: StudentProfile[] = [];
    const available: StudentProfile[] = [];

    for (const student of allStudents) {
      const deptCode = deptById.get(student.departmentId)?.code ?? '';
      if (stagedIds.has(student.id)) {
        if (!eQuery || `${student.name} ${student.rollNo} ${deptCode}`.toLowerCase().includes(eQuery)) {
          enrolled.push(student);
        }
      } else {
        if (availableDeptFilter !== 'ALL' && String(student.departmentId) !== availableDeptFilter) {
          continue;
        }
        if (availableSemFilter !== 'ALL' && String(student.semester) !== availableSemFilter) {
          continue;
        }
        if (aQuery && !`${student.name} ${student.rollNo} ${deptCode}`.toLowerCase().includes(aQuery)) {
          continue;
        }
        available.push(student);
      }
    }

    return { enrolledStudents: enrolled, availableStudents: available };
  }, [
    studentsQuery.data,
    stagedIds,
    enrolledSearch,
    availableSearch,
    availableDeptFilter,
    availableSemFilter,
    deptById,
  ]);

  const handleAddStudentToStage = (studentId: number) => {
    setStagedIds((prev) => {
      const next = new Set(prev);
      next.add(studentId);
      return next;
    });
  };

  const handleRemoveStudentFromStage = (studentId: number) => {
    setStagedIds((prev) => {
      const next = new Set(prev);
      next.delete(studentId);
      return next;
    });
  };

  const handleBulkConfirm = async () => {
    if (!managingCourse) return;
    if (enrollDirty) {
      await api.setCourseEnrollments(managingCourse.id, Array.from(stagedIds));
    }
    bulkEnrollMutation.mutate({
      courseId: managingCourse.id,
      departmentId: availableDeptFilter !== 'ALL' ? Number(availableDeptFilter) : undefined,
      semester: availableSemFilter !== 'ALL' ? Number(availableSemFilter) : undefined,
    });
  };

  const handleExportCsv = () => {
    if (filteredCourses.length === 0) {
      showToast({ message: 'No courses to export', variant: 'info' });
      return;
    }

    const rows: CsvRow[] = filteredCourses.map((course) => ({
      Code: course.code,
      'Course Name': course.name,
      Credits: course.credits,
      Semester: course.semester,
      Department: deptById.get(course.departmentId)?.code ?? String(course.departmentId),
      Faculty: course.facultyId ? (facultyById.get(course.facultyId)?.name ?? 'Unassigned') : 'Unassigned',
      'Enrolled Students': course.enrolledCount ?? 0,
      'Avg Attendance (%)': course.avgAttendance ?? 0,
    }));
    downloadCsv('courses-catalog.csv', rows);
    showToast({ message: `Exported ${rows.length} courses to CSV`, variant: 'info' });
  };

  const columns: Array<ColumnDef<Course>> = [
    {
      id: 'code',
      header: 'Code',
      sortable: true,
      accessor: (r) => r.code,
      render: (r) => <span className="font-mono text-xs font-semibold text-primary">{r.code}</span>,
    },
    {
      id: 'name',
      header: 'Course Name',
      sortable: true,
      accessor: (r) => r.name,
      render: (r) => <span className="font-medium text-text">{r.name}</span>,
    },
    {
      id: 'credits',
      header: 'Credits',
      sortable: true,
      hideOnMobile: true,
      align: 'right',
      accessor: (r) => r.credits,
      render: (r) => <span className="tabular-nums text-muted">{r.credits}</span>,
    },
    {
      id: 'semester',
      header: 'Sem',
      sortable: true,
      accessor: (r) => r.semester,
      render: (r) => <span className="text-xs text-muted">Sem {r.semester}</span>,
    },
    {
      id: 'department',
      header: 'Dept',
      sortable: true,
      accessor: (r) => deptById.get(r.departmentId)?.code ?? '',
      render: (r) => (
        <Badge variant="info">{deptById.get(r.departmentId)?.code ?? '—'}</Badge>
      ),
    },
    {
      id: 'faculty',
      header: 'Faculty',
      sortable: true,
      accessor: (r) =>
        r.facultyId ? (facultyById.get(r.facultyId)?.name ?? 'Unassigned') : 'Unassigned',
      render: (r) => {
        const fac = r.facultyId ? facultyById.get(r.facultyId) : undefined;
        return fac ? (
          <div className="flex items-center gap-2">
            <Avatar name={fac.name} size="sm" />
            <span className="text-xs font-medium text-text">{fac.name}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <StatusBadge status="unassigned" />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openEditDrawer(r, true)}
              className="h-7 px-2.5 text-[11px]"
            >
              Assign
            </Button>
          </div>
        );
      },
    },
    {
      id: 'enrolled',
      header: 'Enrolled',
      sortable: true,
      align: 'right',
      accessor: (r) => r.enrolledCount ?? 0,
      render: (r) => (
        <span className="font-semibold tabular-nums text-text">{r.enrolledCount ?? 0}</span>
      ),
    },
    {
      id: 'avgAttendance',
      header: 'Avg Att.',
      sortable: true,
      hideOnMobile: true,
      align: 'right',
      accessor: (r) => r.avgAttendance ?? 0,
      render: (r) => {
        const pct = r.avgAttendance ?? 0;
        return (
          <span className={`font-semibold tabular-nums ${getAttendanceColor(pct)}`}>
            {pct.toFixed(1)}%
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditDrawer(r)}
            aria-label={`Edit ${r.code}`}
            title="Edit course"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Users className="h-3.5 w-3.5" />}
            onClick={() => openManageStudents(r)}
          >
            Students
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void openDeleteModal(r)}
            aria-label={`Delete ${r.code}`}
            title="Delete course"
            className="text-danger hover:bg-danger/10 hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const enrolledPane = (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-white/10 bg-background/50 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-text">Enrolled ({stagedIds.size})</h3>
        {enrollDirty && <Badge variant="warning">Unsaved changes</Badge>}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-2.5 text-[11px] text-warning">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Removing an enrolled student permanently deletes their attendance and exam marks for this course once saved.
        </span>
      </div>

      <SearchInput
        value={enrolledSearch}
        onDebouncedChange={setEnrolledSearch}
        placeholder="Filter enrolled students..."
        ariaLabel="Filter enrolled students"
      />

      <div className="max-h-72 flex-1 space-y-2 overflow-y-auto pr-1">
        {enrollmentsQuery.isLoading ? (
          <p className="py-6 text-center text-xs text-muted">Loading enrollments...</p>
        ) : enrolledStudents.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted">
            No enrolled students match this filter.
          </p>
        ) : (
          enrolledStudents.map((student) => {
            const deptCode = deptById.get(student.departmentId)?.code ?? '';
            return (
              <div
                key={student.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-panel-light/50 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={student.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-text">{student.name}</p>
                    <p className="truncate text-[11px] text-muted">
                      {student.rollNo} · {deptCode} Sem {student.semester}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleRemoveStudentFromStage(student.id)}
                >
                  Remove
                </Button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const availablePane = (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-white/10 bg-background/50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-text">
          Available students ({availableStudents.length})
        </h3>
        <Button
          size="sm"
          variant="secondary"
          leftIcon={<UserPlus className="h-3.5 w-3.5" />}
          disabled={availableStudents.length === 0 || bulkEnrollMutation.isPending}
          onClick={() => setConfirmBulkOpen(true)}
        >
          Add all matching ({availableStudents.length})
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <SearchInput
          value={availableSearch}
          onDebouncedChange={setAvailableSearch}
          placeholder="Name or roll no..."
          ariaLabel="Search available students"
        />
        <Select
          aria-label="Filter available department"
          value={availableDeptFilter}
          onChange={(e) => setAvailableDeptFilter(e.target.value)}
          options={[
            { value: 'ALL', label: 'All depts' },
            ...(departmentsQuery.data ?? []).map((d) => ({
              value: String(d.id),
              label: d.code,
            })),
          ]}
        />
        <Select
          aria-label="Filter available semester"
          value={availableSemFilter}
          onChange={(e) => setAvailableSemFilter(e.target.value)}
          options={[
            { value: 'ALL', label: 'All semesters' },
            ...[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({
              value: String(s),
              label: `Semester ${s}`,
            })),
          ]}
        />
      </div>

      <div className="max-h-72 flex-1 space-y-2 overflow-y-auto pr-1">
        {availableStudents.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted">
            No additional students match these filters.
          </p>
        ) : (
          availableStudents.map((student) => {
            const deptCode = deptById.get(student.departmentId)?.code ?? '';
            return (
              <div
                key={student.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-panel-light/40 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={student.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-text">{student.name}</p>
                    <p className="truncate text-[11px] text-muted">
                      {student.rollNo} · {deptCode} Sem {student.semester}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => handleAddStudentToStage(student.id)}
                >
                  Add
                </Button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Course Catalog</h1>
          <p className="mt-1 text-sm text-muted">
            Manage courses, faculty assignments, and student enrollments across departments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openAddDrawer}>
            Add course
          </Button>
        </div>
      </div>

      <Card className="p-4 sm:p-5">
        <DataTable
          data={filteredCourses}
          columns={columns}
          loading={coursesQuery.isLoading}
          initialSortId="code"
          toolbar={
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <SearchInput
                  value={searchQuery}
                  onDebouncedChange={setSearchQuery}
                  placeholder="Search by code or course name..."
                  ariaLabel="Search courses"
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  aria-label="Filter by department"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All departments' },
                    ...(departmentsQuery.data ?? []).map((d) => ({
                      value: String(d.id),
                      label: `${d.code} — ${d.name}`,
                    })),
                  ]}
                />
              </div>
              <div className="md:col-span-2">
                <Select
                  aria-label="Filter by semester"
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All semesters' },
                    ...[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({
                      value: String(s),
                      label: `Semester ${s}`,
                    })),
                  ]}
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  aria-label="Filter by faculty"
                  value={facultyFilter}
                  onChange={(e) => handleFacultyFilterChange(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All faculty' },
                    { value: UNASSIGNED_VALUE, label: 'Unassigned only' },
                    ...(facultyQuery.data ?? []).map((f) => ({
                      value: String(f.id),
                      label: `${f.name} (${deptById.get(f.departmentId)?.code ?? f.departmentId})`,
                    })),
                  ]}
                />
              </div>
            </div>
          }
          emptyState={
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No courses match these filters"
              description="Adjust your search or filters, or create a new course."
              action={
                <Button size="sm" onClick={openAddDrawer}>
                  Add course
                </Button>
              }
            />
          }
          renderMobileCard={(course) => {
            const deptCode = deptById.get(course.departmentId)?.code ?? '—';
            const fac = course.facultyId ? facultyById.get(course.facultyId) : undefined;
            return (
              <div className="space-y-3 rounded-xl border border-white/10 bg-panel-light/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{course.code}</span>
                      <Badge variant="info">{deptCode}</Badge>
                      <span className="text-xs text-muted">Sem {course.semester}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-text">{course.name}</p>
                  </div>
                  <span className="text-xs text-muted">{course.credits} cr</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {fac ? (
                    <div className="flex items-center gap-2">
                      <Avatar name={fac.name} size="sm" />
                      <span className="text-text">{fac.name}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <StatusBadge status="unassigned" />
                      <Button size="sm" variant="secondary" onClick={() => openEditDrawer(course, true)}>
                        Assign
                      </Button>
                    </div>
                  )}

                  <span className="text-muted">
                    Enrolled: <strong className="text-text">{course.enrolledCount ?? 0}</strong>
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button size="sm" variant="ghost" onClick={() => openEditDrawer(course)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => openManageStudents(course)}>
                    Manage students
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void openDeleteModal(course)}>
                    Delete
                  </Button>
                </div>
              </div>
            );
          }}
        />
      </Card>

      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingCourse(null);
        }}
        dirty={form.dirty}
        title={editingCourse ? `Edit ${editingCourse.code}` : 'Add Course'}
        description={
          editingCourse
            ? 'Update course metadata or change the assigned faculty member.'
            : 'Create a new course and optionally assign a faculty member.'
        }
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setDrawerOpen(false);
                setEditingCourse(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="course-drawer-form"
              loading={saveMutation.isPending}
            >
              {editingCourse ? 'Save changes' : 'Create course'}
            </Button>
          </div>
        }
      >
        <form id="course-drawer-form" onSubmit={form.handleSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
              {serverError}
            </div>
          )}

          <FormField
            label="Course code"
            required
            error={form.errors.code}
            hint="Automatically uppercased (e.g. CS501)"
          >
            <Input
              value={form.values.code}
              onChange={(e) => form.setValue('code', e.target.value.toUpperCase())}
              onBlur={() => form.handleBlur('code')}
              placeholder="CS501"
            />
          </FormField>

          <FormField label="Course name" required error={form.errors.name}>
            <Input
              value={form.values.name}
              onChange={(e) => form.setValue('name', e.target.value)}
              onBlur={() => form.handleBlur('name')}
              placeholder="Distributed Systems"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Credits" required error={form.errors.credits}>
              <Select
                value={String(form.values.credits)}
                onChange={(e) => form.setValue('credits', Number(e.target.value))}
                options={[1, 2, 3, 4, 5, 6].map((c) => ({
                  value: String(c),
                  label: `${c} credit${c === 1 ? '' : 's'}`,
                }))}
              />
            </FormField>

            <FormField label="Semester" required error={form.errors.semester}>
              <Select
                value={String(form.values.semester)}
                onChange={(e) => form.setValue('semester', Number(e.target.value))}
                options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({
                  value: String(s),
                  label: `Semester ${s}`,
                }))}
              />
            </FormField>
          </div>

          <FormField label="Department" required error={form.errors.departmentId}>
            <Select
              value={String(form.values.departmentId)}
              onChange={(e) => {
                const nextDeptId = Number(e.target.value);
                form.setValue('departmentId', nextDeptId);
                if (!showAllDeptFaculty && form.values.facultyId) {
                  const chosen = facultyQuery.data?.find(
                    (f) => String(f.id) === form.values.facultyId
                  );
                  if (chosen && chosen.departmentId !== nextDeptId) {
                    form.setValue('facultyId', '');
                  }
                }
              }}
              options={(departmentsQuery.data ?? []).map((d) => ({
                value: String(d.id),
                label: `${d.code} — ${d.name}`,
              }))}
            />
          </FormField>

          <div className="space-y-2 pt-1">
            <Checkbox
              label="Show faculty from all departments"
              checked={showAllDeptFaculty}
              onChange={(e) => setShowAllDeptFaculty(e.target.checked)}
            />

            <FormField
              label="Assigned faculty"
              error={form.errors.facultyId}
              hint="Leave unassigned to populate it later."
            >
              <Select
                value={form.values.facultyId ?? ''}
                onChange={(e) => form.setValue('facultyId', e.target.value)}
                options={drawerFacultyOptions}
              />
            </FormField>
          </div>
        </form>
      </Drawer>

      <Modal
        open={Boolean(managingCourse)}
        onClose={attemptCloseEnrollmentModal}
        title={
          managingCourse
            ? `Manage Enrollments — ${managingCourse.code} (${managingCourse.name})`
            : 'Manage Enrollments'
        }
        className="max-w-5xl"
      >
        <div className="space-y-4">
          {isMobile ? (
            <div className="space-y-3">
              <Tabs
                value={mobileEnrollTab}
                onChange={setMobileEnrollTab}
                options={[
                  { value: 'enrolled', label: `Enrolled (${stagedIds.size})` },
                  { value: 'available', label: `Available (${availableStudents.length})` },
                ]}
              />
              {mobileEnrollTab === 'enrolled' ? enrolledPane : availablePane}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {enrolledPane}
              {availablePane}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <p className="text-xs text-muted">
              {enrollDirty
                ? `${stagedIds.size} student${stagedIds.size === 1 ? '' : 's'} staged — click Save enrollments to apply.`
                : 'No pending enrollment edits.'}
            </p>
            <div className="flex items-center gap-2.5">
              <Button variant="ghost" onClick={attemptCloseEnrollmentModal}>
                Cancel
              </Button>
              <Button
                loading={saveEnrollmentsMutation.isPending}
                disabled={!enrollDirty}
                onClick={() => {
                  if (!managingCourse) return;
                  saveEnrollmentsMutation.mutate({
                    courseId: managingCourse.id,
                    ids: Array.from(stagedIds),
                  });
                }}
              >
                Save enrollments
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDiscardEnrollOpen}
        title="Discard enrollment changes?"
        message="You have unsaved enrollment additions or removals for this course. Discard them?"
        confirmLabel="Discard"
        danger
        onConfirm={() => {
          setConfirmDiscardEnrollOpen(false);
          setManagingCourse(null);
        }}
        onCancel={() => setConfirmDiscardEnrollOpen(false)}
      />

      <ConfirmDialog
        open={confirmBulkOpen}
        title="Bulk enroll matching students?"
        message={`Enroll all ${availableStudents.length} filtered available student${
          availableStudents.length === 1 ? '' : 's'
        } into ${managingCourse?.code ?? 'this course'}?`}
        confirmLabel="Enroll matching"
        onConfirm={() => void handleBulkConfirm()}
        onCancel={() => setConfirmBulkOpen(false)}
      />

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.code ?? 'course'}?`}
        description={`This permanently removes "${deleteTarget?.name ?? ''}" and all student records associated with it.`}
        confirmText={deleteTarget?.code}
        cascadeSummary={
          deleteCascades
            ? `Cascade impact: ${deleteCascades.enrollments} enrollment(s), ${deleteCascades.attendance} attendance record(s), and ${deleteCascades.marks} exam mark(s) will be permanently deleted.`
            : undefined
        }
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteCascades(null);
        }}
      />
    </div>
  );
}

export default AdminCourses;
