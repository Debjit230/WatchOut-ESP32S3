import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Edit3,
  Eye,
  GraduationCap,
  KeyRound,
  Plus,
  Power,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '@/api';
import { ConfirmDelete } from '@/components/admin/ConfirmDelete';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PasswordRevealModal } from '@/components/ui/PasswordRevealModal';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Switch } from '@/components/ui/Switch';
import { Tabs } from '@/components/ui/Tabs';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useZodForm } from '@/hooks/useZodForm';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatDateTime, getAttendanceColor } from '@/lib/utils';
import { studentFormSchema, type StudentFormValues } from '@/lib/validators';
import type { CascadeCounts, StudentProfile } from '@/types';

const ImportStudentsModal = lazy(
  () => import('@/components/admin/ImportStudentsModal')
);

type ProfileTab = 'overview' | 'courses' | 'activity';

function computeSuggestedRoll(
  students: StudentProfile[],
  deptCode: string,
  batchYear: number
): string {
  const prefix = `${deptCode}${batchYear}`;
  let maxSeq = 0;
  for (const s of students) {
    if (s.rollNo.startsWith(prefix)) {
      const tail = Number(s.rollNo.slice(prefix.length));
      if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Admin students management page with URL-synced filters, DataTable,
 * add/edit Drawer, profile Modal, password reset, bulk actions, and CSV import/export.
 */
export function AdminStudents() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string | number>>(new Set());

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const [viewingStudent, setViewingStudent] = useState<StudentProfile | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>('overview');

  const [importOpen, setImportOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StudentProfile | null>(null);
  const [revealedAuth, setRevealedAuth] = useState<{
    email: string;
    password: string;
    title: string;
  } | null>(null);

  const [toggleTarget, setToggleTarget] = useState<StudentProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentProfile | null>(null);
  const [deleteCascades, setDeleteCascades] = useState<CascadeCounts | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const studentsQuery = useQuery({
    queryKey: ['admin', 'students'],
    queryFn: () => api.listStudents(),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.listDepartments(),
  });

  const profileDashboardQuery = useQuery({
    queryKey: ['student', 'dashboard', viewingStudent?.id],
    queryFn: () => api.getStudentDashboard(viewingStudent!.id),
    enabled: Boolean(viewingStudent && profileTab === 'courses'),
  });

  const profileAuditQuery = useQuery({
    queryKey: ['admin', 'audit', 'Student'],
    queryFn: () => api.listAuditLog({ entity: 'Student' }),
    enabled: Boolean(viewingStudent && profileTab === 'activity'),
  });

  const students = studentsQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments]
  );

  // URL param filters
  const deptFilter = searchParams.get('dept') ?? 'ALL';
  const semFilter = searchParams.get('sem') ?? 'ALL';
  const batchFilter = searchParams.get('batch') ?? 'ALL';
  const statusFilter = searchParams.get('status') ?? 'ALL';
  const specialFilter = searchParams.get('filter') ?? '';
  const lowAttendanceOnly = specialFilter === 'lowattendance';
  const noCoursesOnly = specialFilter === 'nocourses';

  const setFilterParam = (key: string, value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === 'ALL') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true }
    );
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const form = useZodForm<StudentFormValues>({
    schema: studentFormSchema,
    initialValues: {
      name: '',
      email: '',
      rollNo: '',
      departmentId: 1,
      semester: 3,
      batchYear: new Date().getFullYear(),
      phone: '',
      guardianName: '',
      dateOfBirth: '',
      address: '',
    },
    onSubmit: async (values) => {
      setServerError(null);
      if (editingStudent) {
        await updateMutation.mutateAsync({ id: editingStudent.id, values });
      } else {
        await createMutation.mutateAsync(values);
      }
    },
  });

  const openCreateDrawer = () => {
    const defaultDept = departments[0];
    const currentYear = new Date().getFullYear();
    setEditingStudent(null);
    setServerError(null);
    form.reset({
      name: '',
      email: '',
      rollNo: defaultDept ? computeSuggestedRoll(students, defaultDept.code, currentYear) : '',
      departmentId: defaultDept?.id ?? 1,
      semester: 3,
      batchYear: currentYear,
      phone: '',
      guardianName: '',
      dateOfBirth: '',
      address: '',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (student: StudentProfile) => {
    setEditingStudent(student);
    setServerError(null);
    form.reset({
      name: student.name,
      email: student.email,
      rollNo: student.rollNo,
      departmentId: student.departmentId,
      semester: student.semester,
      batchYear: student.batchYear,
      phone: student.phone ?? '',
      guardianName: student.guardianName ?? '',
      dateOfBirth: student.dateOfBirth ?? '',
      address: student.address ?? '',
    });
    setDrawerOpen(true);
  };

  // Auto-open Drawer when navigated with ?new=1
  useEffect(() => {
    if (searchParams.get('new') === '1' && departments.length > 0) {
      openCreateDrawer();
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('new');
          return next;
        },
        { replace: true }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, departments.length]);

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
      queryClient.invalidateQueries({ queryKey: ['faculty'] }),
      queryClient.invalidateQueries({ queryKey: ['student'] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (values: StudentFormValues) => api.createStudent(values),
    onSuccess: async (created) => {
      setDrawerOpen(false);
      showToast({ message: `Created student ${created.name}`, variant: 'success' });
      setRevealedAuth({
        title: 'Student Account Created',
        email: created.email,
        password: 'Student@123',
      });
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to create student';
      if (msg.toLowerCase().includes('email')) form.setFieldError('email', msg);
      else if (msg.toLowerCase().includes('roll')) form.setFieldError('rollNo', msg);
      else setServerError(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: StudentFormValues }) =>
      api.updateStudent(id, values),
    onSuccess: async (updated) => {
      setDrawerOpen(false);
      if (viewingStudent?.id === updated.id) setViewingStudent(updated);
      showToast({ message: `Updated ${updated.name}`, variant: 'success' });
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to update student';
      if (msg.toLowerCase().includes('email')) form.setFieldError('email', msg);
      else if (msg.toLowerCase().includes('roll')) form.setFieldError('rollNo', msg);
      else setServerError(msg);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      api.setUserActive(userId, isActive),
    onSuccess: async (_void, vars) => {
      setToggleTarget(null);
      showToast({
        message: vars.isActive ? 'Student activated' : 'Student deactivated',
        variant: 'success',
      });
      await invalidateAll();
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Action failed',
        variant: 'danger',
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (userId: number) => api.resetUserPassword(userId),
    onSuccess: async (res) => {
      const email = resetTarget?.email ?? '';
      setResetTarget(null);
      setRevealedAuth({
        title: 'Temporary Password Reset',
        email,
        password: res.temporaryPassword,
      });
      await invalidateAll();
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Reset failed',
        variant: 'danger',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteStudent(id),
    onSuccess: async () => {
      setDeleteTarget(null);
      setDeleteCascades(null);
      showToast({ message: 'Student deleted', variant: 'success' });
      await invalidateAll();
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Delete failed',
        variant: 'danger',
      });
    },
  });

  const handleOpenDelete = async (student: StudentProfile) => {
    setDeleteTarget(student);
    setDeleteCascades(null);
    const counts = await api.getCascadeCounts('student', student.id);
    setDeleteCascades(counts);
  };

  const handleBulkActive = async (isActive: boolean) => {
    const targets = students.filter((s) => selectedIds.has(s.id));
    await Promise.all(targets.map((s) => api.setUserActive(s.userId, isActive)));
    setSelectedIds(new Set());
    showToast({
      message: `${isActive ? 'Activated' : 'Deactivated'} ${targets.length} students`,
      variant: 'success',
    });
    await invalidateAll();
  };

  const handleBulkDelete = async () => {
    const targets = students.filter((s) => selectedIds.has(s.id));
    await Promise.all(targets.map((s) => api.deleteStudent(s.id)));
    setBulkDeleteOpen(false);
    setSelectedIds(new Set());
    showToast({ message: `Deleted ${targets.length} students`, variant: 'success' });
    await invalidateAll();
  };

  const batchOptions = useMemo(() => {
    const years = Array.from(new Set(students.map((s) => s.batchYear))).sort((a, b) => b - a);
    return [
      { value: 'ALL', label: 'All batches' },
      ...years.map((y) => ({ value: String(y), label: `Batch ${y}` })),
    ];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (deptFilter !== 'ALL' && String(s.departmentId) !== deptFilter) return false;
      if (semFilter !== 'ALL' && String(s.semester) !== semFilter) return false;
      if (batchFilter !== 'ALL' && String(s.batchYear) !== batchFilter) return false;
      if (statusFilter === 'ACTIVE' && s.isActive === false) return false;
      if (statusFilter === 'INACTIVE' && s.isActive !== false) return false;
      if (lowAttendanceOnly && (s.attendancePercentage ?? 0) >= 75) return false;
      if (noCoursesOnly && (s.coursesCount ?? 0) > 0) return false;
      if (q) {
        const match =
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.rollNo.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    students,
    deptFilter,
    semFilter,
    batchFilter,
    statusFilter,
    lowAttendanceOnly,
    noCoursesOnly,
    searchQuery,
  ]);

  const handleExportCsv = (rowsToExport: StudentProfile[]) => {
    const rows = rowsToExport.map((s) => ({
      'Roll No': s.rollNo,
      Name: s.name,
      Email: s.email,
      Department: deptMap.get(s.departmentId)?.code ?? s.departmentId,
      Semester: s.semester,
      Batch: s.batchYear,
      'Attendance %': s.attendancePercentage ?? 0,
      Courses: s.coursesCount ?? 0,
      Status: s.isActive === false ? 'Inactive' : 'Active',
    }));
    downloadCsv('students-export.csv', rows);
  };

  const columns: Array<ColumnDef<StudentProfile>> = useMemo(
    () => [
      {
        id: 'name',
        header: 'Student',
        sortable: true,
        accessor: (row) => row.name,
        render: (row) => (
          <div className="flex items-center gap-3">
            <Avatar name={row.name} size="sm" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-text">{row.name}</p>
              <p className="truncate text-xs text-muted">{row.email}</p>
            </div>
          </div>
        ),
      },
      {
        id: 'rollNo',
        header: 'Roll No',
        sortable: true,
        accessor: (row) => row.rollNo,
        render: (row) => (
          <span className="font-mono text-xs font-semibold text-primary">{row.rollNo}</span>
        ),
      },
      {
        id: 'department',
        header: 'Dept',
        sortable: true,
        accessor: (row) => deptMap.get(row.departmentId)?.code ?? '',
        render: (row) => (
          <Badge variant="info">
            {deptMap.get(row.departmentId)?.code ?? `#${row.departmentId}`}
          </Badge>
        ),
      },
      {
        id: 'semester',
        header: 'Sem',
        sortable: true,
        hideOnMobile: true,
        accessor: (row) => row.semester,
        render: (row) => <span className="text-xs text-text">Sem {row.semester}</span>,
      },
      {
        id: 'batchYear',
        header: 'Batch',
        sortable: true,
        hideOnMobile: true,
        accessor: (row) => row.batchYear,
      },
      {
        id: 'attendance',
        header: 'Attendance',
        sortable: true,
        align: 'right',
        accessor: (row) => row.attendancePercentage ?? 0,
        render: (row) => {
          const pct = row.attendancePercentage ?? 0;
          return (
            <span className={cn('font-semibold', getAttendanceColor(pct))}>{pct}%</span>
          );
        },
      },
      {
        id: 'courses',
        header: 'Courses',
        sortable: true,
        align: 'right',
        accessor: (row) => row.coursesCount ?? 0,
      },
      {
        id: 'status',
        header: 'Status',
        sortable: true,
        accessor: (row) => (row.isActive === false ? 'Inactive' : 'Active'),
        render: (row) => (
          <StatusBadge status={row.isActive === false ? 'inactive' : 'active'} />
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => {
                setProfileTab('overview');
                setViewingStudent(row);
              }}
              aria-label={`View ${row.name}`}
              title="View profile"
              className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-primary"
            >
              <Eye className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => openEditDrawer(row)}
              aria-label={`Edit ${row.name}`}
              title="Edit"
              className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-primary"
            >
              <Edit3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setResetTarget(row)}
              aria-label={`Reset password for ${row.name}`}
              title="Reset password"
              className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-warning"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setToggleTarget(row)}
              aria-label={
                row.isActive === false ? `Activate ${row.name}` : `Deactivate ${row.name}`
              }
              title={row.isActive === false ? 'Activate' : 'Deactivate'}
              className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-primary"
            >
              <Power className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleOpenDelete(row)}
              aria-label={`Delete ${row.name}`}
              title="Delete"
              className="rounded-lg p-1.5 text-muted hover:bg-danger/15 hover:text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deptMap]
  );

  if (studentsQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load students</p>
        <p className="mt-1 text-sm text-muted">
          {studentsQuery.error instanceof Error
            ? studentsQuery.error.message
            : 'Please try again.'}
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" onClick={() => studentsQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <DataTable
        data={filteredStudents}
        columns={columns}
        loading={studentsQuery.isLoading}
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        rowClassName={(row) => (row.isActive === false ? 'opacity-55' : '')}
        bulkActions={
          <>
            <Button variant="secondary" size="sm" onClick={() => handleBulkActive(true)}>
              Activate
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleBulkActive(false)}>
              Deactivate
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                handleExportCsv(students.filter((s) => selectedIds.has(s.id)))
              }
            >
              Export selected
            </Button>
            <Button variant="danger" size="sm" onClick={() => setBulkDeleteOpen(true)}>
              Delete selected
            </Button>
          </>
        }
        toolbar={
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full lg:max-w-sm">
                <SearchInput
                  value={searchQuery}
                  onDebouncedChange={setSearchQuery}
                  placeholder="Search name, email, or roll no..."
                  ariaLabel="Search students"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setImportOpen(true)}
                  leftIcon={<Upload className="h-4 w-4" />}
                >
                  Import CSV
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={filteredStudents.length === 0}
                  onClick={() => handleExportCsv(filteredStudents)}
                  leftIcon={<Download className="h-4 w-4" />}
                >
                  Export CSV
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={openCreateDrawer}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Add student
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Select
                label="Department"
                value={deptFilter}
                onChange={(e) => setFilterParam('dept', e.target.value)}
                options={[
                  { value: 'ALL', label: 'All departments' },
                  ...departments.map((d) => ({ value: String(d.id), label: `${d.code} — ${d.name}` })),
                ]}
              />
              <Select
                label="Semester"
                value={semFilter}
                onChange={(e) => setFilterParam('sem', e.target.value)}
                options={[
                  { value: 'ALL', label: 'All semesters' },
                  ...[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({
                    value: String(s),
                    label: `Semester ${s}`,
                  })),
                ]}
              />
              <Select
                label="Batch year"
                value={batchFilter}
                onChange={(e) => setFilterParam('batch', e.target.value)}
                options={batchOptions}
              />
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setFilterParam('status', e.target.value)}
                options={[
                  { value: 'ALL', label: 'All statuses' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
              />
              <div className="flex items-end pb-1">
                <Switch
                  label="Low attendance (<75%)"
                  checked={lowAttendanceOnly}
                  onChange={(checked) =>
                    setFilterParam('filter', checked ? 'lowattendance' : '')
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-muted">
              <span aria-live="polite">
                Showing <strong className="text-text">{filteredStudents.length}</strong> of{' '}
                {students.length} students
                {noCoursesOnly && ' (0 courses filter active)'}
              </span>
              <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                Clear filters
              </Button>
            </div>
          </Card>
        }
        emptyState={
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="No students found"
            description="Adjust your filters or add a new student account."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateDrawer}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add student
              </Button>
            }
          />
        }
      />

      {/* Add / Edit Student Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        dirty={form.dirty}
        title={editingStudent ? `Edit ${editingStudent.name}` : 'Add New Student'}
        description={
          editingStudent
            ? 'Update academic profile details'
            : 'Creates a student profile and login account (default password: Student@123)'
        }
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" size="sm" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="student-form"
              variant="primary"
              size="sm"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editingStudent ? 'Save changes' : 'Create student'}
            </Button>
          </div>
        }
      >
        <form id="student-form" onSubmit={form.handleSubmit} className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-danger/50 bg-danger/15 px-3.5 py-2.5 text-xs text-danger"
            >
              {serverError}
            </div>
          )}

          <FormField label="Full Name" required error={form.errors.name}>
            <Input
              value={form.values.name}
              onChange={(e) => form.setValue('name', e.target.value)}
              onBlur={() => form.handleBlur('name')}
              placeholder="e.g. Aarav Mukherjee"
            />
          </FormField>

          <FormField
            label="Email"
            required
            error={form.errors.email}
            hint={
              editingStudent
                ? 'Email is tied to login credentials and cannot be edited here.'
                : undefined
            }
          >
            <Input
              type="email"
              value={form.values.email}
              disabled={Boolean(editingStudent)}
              onChange={(e) => form.setValue('email', e.target.value)}
              onBlur={() => form.handleBlur('email')}
              placeholder="student@gcelt.edu"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Department" required error={form.errors.departmentId}>
              <Select
                value={String(form.values.departmentId)}
                onChange={(e) => {
                  const nextDeptId = Number(e.target.value);
                  form.setValue('departmentId', nextDeptId);
                  if (!editingStudent) {
                    const deptCode = deptMap.get(nextDeptId)?.code ?? '';
                    if (deptCode) {
                      form.setValue(
                        'rollNo',
                        computeSuggestedRoll(students, deptCode, form.values.batchYear)
                      );
                    }
                  }
                }}
                options={departments.map((d) => ({
                  value: String(d.id),
                  label: `${d.code} — ${d.name}`,
                }))}
              />
            </FormField>

            <FormField label="Roll Number" required error={form.errors.rollNo}>
              <Input
                value={form.values.rollNo}
                onChange={(e) => form.setValue('rollNo', e.target.value.toUpperCase())}
                onBlur={() => form.handleBlur('rollNo')}
                placeholder="CSE2024001"
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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

            <FormField label="Batch Year" required error={form.errors.batchYear}>
              <Input
                type="number"
                value={form.values.batchYear}
                onChange={(e) => form.setValue('batchYear', Number(e.target.value))}
                onBlur={() => form.handleBlur('batchYear')}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Phone"
              error={form.errors.phone}
              hint="10-digit Indian mobile number"
            >
              <Input
                value={form.values.phone ?? ''}
                onChange={(e) => form.setValue('phone', e.target.value)}
                onBlur={() => form.handleBlur('phone')}
                placeholder="9830012345"
              />
            </FormField>

            <FormField label="Date of Birth" error={form.errors.dateOfBirth}>
              <Input
                type="date"
                value={form.values.dateOfBirth ?? ''}
                onChange={(e) => form.setValue('dateOfBirth', e.target.value)}
                onBlur={() => form.handleBlur('dateOfBirth')}
              />
            </FormField>
          </div>

          <FormField label="Guardian Name" error={form.errors.guardianName}>
            <Input
              value={form.values.guardianName ?? ''}
              onChange={(e) => form.setValue('guardianName', e.target.value)}
              placeholder="Optional"
            />
          </FormField>

          <FormField label="Address" error={form.errors.address}>
            <Textarea
              value={form.values.address ?? ''}
              onChange={(e) => form.setValue('address', e.target.value)}
              placeholder="Optional"
            />
          </FormField>
        </form>
      </Drawer>

      {/* Student Profile Detail Modal */}
      <Modal
        open={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        title="Student Profile"
        className="max-w-2xl"
      >
        {viewingStudent && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <Avatar name={viewingStudent.name} size="lg" />
                <div>
                  <h3 className="text-lg font-bold text-text">{viewingStudent.name}</h3>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="info">{viewingStudent.rollNo}</Badge>
                    <Badge variant="default">
                      {deptMap.get(viewingStudent.departmentId)?.code ?? ''}
                    </Badge>
                    <Badge variant="default">Sem {viewingStudent.semester}</Badge>
                    <StatusBadge
                      status={viewingStudent.isActive === false ? 'inactive' : 'active'}
                    />
                  </div>
                </div>
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = viewingStudent;
                  setViewingStudent(null);
                  openEditDrawer(target);
                }}
                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
              >
                Edit
              </Button>
            </div>

            <Tabs
              ariaLabel="Student profile sections"
              options={[
                { value: 'overview', label: 'Overview' },
                { value: 'courses', label: 'Courses' },
                { value: 'activity', label: 'Activity' },
              ]}
              value={profileTab}
              onChange={setProfileTab}
            />

            {profileTab === 'overview' && (
              <div className="grid gap-3 rounded-xl border border-white/10 bg-panel-light/40 p-4 text-xs sm:grid-cols-2">
                <p>
                  <span className="text-muted">Email:</span>{' '}
                  <strong className="text-text">{viewingStudent.email}</strong>
                </p>
                <p>
                  <span className="text-muted">Batch Year:</span>{' '}
                  <strong className="text-text">{viewingStudent.batchYear}</strong>
                </p>
                <p>
                  <span className="text-muted">Phone:</span>{' '}
                  <strong className="text-text">{viewingStudent.phone || '—'}</strong>
                </p>
                <p>
                  <span className="text-muted">Date of Birth:</span>{' '}
                  <strong className="text-text">
                    {viewingStudent.dateOfBirth
                      ? formatDate(viewingStudent.dateOfBirth)
                      : '—'}
                  </strong>
                </p>
                <p>
                  <span className="text-muted">Guardian:</span>{' '}
                  <strong className="text-text">
                    {viewingStudent.guardianName || '—'}
                  </strong>
                </p>
                <p>
                  <span className="text-muted">Address:</span>{' '}
                  <strong className="text-text">{viewingStudent.address || '—'}</strong>
                </p>
              </div>
            )}

            {profileTab === 'courses' && (
              <div className="space-y-3">
                {profileDashboardQuery.isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : (profileDashboardQuery.data?.courseAttendance ?? []).length === 0 ? (
                  <p className="text-xs text-muted">
                    This student is not enrolled in any courses yet.
                  </p>
                ) : (
                  (profileDashboardQuery.data?.courseAttendance ?? []).map((ca) => {
                    const mark = profileDashboardQuery.data?.marksSummary.find(
                      (m) => m.course.id === ca.course.id
                    );
                    return (
                      <div
                        key={ca.course.id}
                        className="rounded-xl border border-white/10 bg-panel-light/40 p-3.5 text-xs"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-semibold text-text">
                            {ca.course.code} &mdash; {ca.course.name}
                          </span>
                          <span className="text-muted">
                            Marks: <strong className="text-primary">{mark?.percentage ?? 0}%</strong>
                          </span>
                        </div>
                        <ProgressBar value={ca.percentage} label="Attendance" />
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {profileTab === 'activity' && (
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {profileAuditQuery.isLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : (
                  (profileAuditQuery.data ?? [])
                    .filter(
                      (e) =>
                        e.entityId === viewingStudent.id ||
                        e.details.includes(viewingStudent.rollNo)
                    )
                    .map((e) => (
                      <div
                        key={e.id}
                        className="flex justify-between rounded-xl border border-white/10 bg-panel-light/40 p-3 text-xs"
                      >
                        <span className="text-text">{e.details}</span>
                        <span className="text-muted">{formatDateTime(e.createdAt)}</span>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Lazy-loaded CSV Import Wizard */}
      <Suspense fallback={null}>
        <ImportStudentsModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          departments={departments}
          existingStudents={students}
        />
      </Suspense>

      {/* Reset password confirmation */}
      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="Reset student password?"
        message={`Reset the password for ${resetTarget?.name ?? ''} (${resetTarget?.email ?? ''}) back to the default temporary password?`}
        confirmLabel="Reset password"
        onConfirm={() => {
          if (resetTarget) resetPasswordMutation.mutate(resetTarget.userId);
        }}
        onCancel={() => setResetTarget(null)}
      />

      {/* Activate / Deactivate confirmation */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.isActive === false
            ? 'Activate student account?'
            : 'Deactivate student account?'
        }
        message={
          toggleTarget?.isActive === false
            ? `${toggleTarget.name} will be able to log in again.`
            : `${toggleTarget?.name ?? ''} will not be able to log in while deactivated.`
        }
        confirmLabel={toggleTarget?.isActive === false ? 'Activate' : 'Deactivate'}
        danger={toggleTarget?.isActive !== false}
        onConfirm={() => {
          if (toggleTarget) {
            toggleActiveMutation.mutate({
              userId: toggleTarget.userId,
              isActive: toggleTarget.isActive === false,
            });
          }
        }}
        onCancel={() => setToggleTarget(null)}
      />

      {/* Cascade Delete Confirmation */}
      <ConfirmDelete
        open={Boolean(deleteTarget)}
        title="Delete student permanently?"
        description={`This will permanently remove ${deleteTarget?.name ?? ''} (${deleteTarget?.rollNo ?? ''}) and their login account.`}
        confirmText={deleteTarget?.rollNo}
        cascadeSummary={
          deleteCascades
            ? `This will also delete: ${deleteCascades.enrollments} enrollments, ${deleteCascades.attendance} attendance records, ${deleteCascades.marks} marks.`
            : 'Calculating related records...'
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

      {/* Bulk delete confirmation */}
      <ConfirmDialog
        open={bulkDeleteOpen}
        title={`Delete ${selectedIds.size} selected students?`}
        message="All selected student profiles, enrollments, attendance records, and marks will be permanently removed."
        confirmLabel="Delete selected"
        danger
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      <PasswordRevealModal
        open={Boolean(revealedAuth)}
        onClose={() => setRevealedAuth(null)}
        title={revealedAuth?.title}
        accountEmail={revealedAuth?.email}
        temporaryPassword={revealedAuth?.password ?? null}
      />
    </div>
  );
}

export default AdminStudents;
