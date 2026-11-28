import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  Power,
  Trash2,
  Users,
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
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { useZodForm } from '@/hooks/useZodForm';
import { facultyFormSchema, type FacultyFormValues } from '@/lib/validators';
import type { CascadeCounts, FacultyProfile } from '@/types';

const DESIGNATIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Guest Lecturer',
];

function computeSuggestedEmployeeId(faculty: FacultyProfile[]): string {
  let maxNum = 0;
  for (const f of faculty) {
    const match = /^FAC(\d+)$/i.exec(f.employeeId);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `FAC${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Admin faculty directory with workload inspection, course assignment,
 * password reset, activation toggles, and cascade-safe deletion.
 */
export function AdminFaculty() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [designationFilter, setDesignationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [noCoursesOnly, setNoCoursesOnly] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyProfile | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const [viewingFaculty, setViewingFaculty] = useState<FacultyProfile | null>(null);
  const [assignCourseId, setAssignCourseId] = useState<string>('');

  const [resetTarget, setResetTarget] = useState<FacultyProfile | null>(null);
  const [revealedAuth, setRevealedAuth] = useState<{
    email: string;
    password: string;
    title: string;
  } | null>(null);
  const [toggleTarget, setToggleTarget] = useState<FacultyProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FacultyProfile | null>(null);
  const [deleteCascades, setDeleteCascades] = useState<CascadeCounts | null>(null);

  const facultyQuery = useQuery({
    queryKey: ['admin', 'faculty'],
    queryFn: () => api.listFaculty(),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.listDepartments(),
  });

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses'],
    queryFn: () => api.listCourses(),
  });

  const faculty = facultyQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const courses = coursesQuery.data ?? [];

  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments]
  );

  const unassignedCourses = useMemo(
    () => courses.filter((c) => !c.facultyId),
    [courses]
  );

  const form = useZodForm<FacultyFormValues>({
    schema: facultyFormSchema,
    initialValues: {
      name: '',
      email: '',
      employeeId: '',
      departmentId: 1,
      designation: 'Assistant Professor',
      phone: '',
    },
    onSubmit: async (values) => {
      setServerError(null);
      if (editingFaculty) {
        await updateMutation.mutateAsync({ id: editingFaculty.id, values });
      } else {
        await createMutation.mutateAsync(values);
      }
    },
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
      queryClient.invalidateQueries({ queryKey: ['faculty'] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (values: FacultyFormValues) => api.createFaculty(values),
    onSuccess: async (created) => {
      setDrawerOpen(false);
      showToast({ message: `Created faculty ${created.name}`, variant: 'success' });
      setRevealedAuth({
        title: 'Faculty Account Created',
        email: created.email,
        password: 'Faculty@123',
      });
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to create faculty';
      if (msg.toLowerCase().includes('email')) form.setFieldError('email', msg);
      else if (msg.toLowerCase().includes('employee')) form.setFieldError('employeeId', msg);
      else setServerError(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: FacultyFormValues }) =>
      api.updateFaculty(id, values),
    onSuccess: async (updated) => {
      setDrawerOpen(false);
      if (viewingFaculty?.id === updated.id) setViewingFaculty(updated);
      showToast({ message: `Updated ${updated.name}`, variant: 'success' });
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to update faculty';
      if (msg.toLowerCase().includes('email')) form.setFieldError('email', msg);
      else if (msg.toLowerCase().includes('employee')) form.setFieldError('employeeId', msg);
      else setServerError(msg);
    },
  });

  const assignCourseMutation = useMutation({
    mutationFn: ({ courseId, facultyId }: { courseId: number; facultyId: number }) =>
      api.updateCourse(courseId, { facultyId }),
    onSuccess: async () => {
      setAssignCourseId('');
      showToast({ message: 'Course assigned to faculty', variant: 'success' });
      await invalidateAll();
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Assignment failed',
        variant: 'danger',
      });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      api.setUserActive(userId, isActive),
    onSuccess: async (_void, vars) => {
      setToggleTarget(null);
      showToast({
        message: vars.isActive ? 'Faculty activated' : 'Faculty deactivated',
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
    mutationFn: (id: number) => api.deleteFaculty(id),
    onSuccess: async () => {
      setDeleteTarget(null);
      setDeleteCascades(null);
      showToast({ message: 'Faculty deleted', variant: 'success' });
      await invalidateAll();
    },
    onError: (err) => {
      showToast({
        message: err instanceof Error ? err.message : 'Delete failed',
        variant: 'danger',
      });
    },
  });

  const openCreateDrawer = () => {
    setEditingFaculty(null);
    setServerError(null);
    form.reset({
      name: '',
      email: '',
      employeeId: computeSuggestedEmployeeId(faculty),
      departmentId: departments[0]?.id ?? 1,
      designation: 'Assistant Professor',
      phone: '',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (member: FacultyProfile) => {
    setEditingFaculty(member);
    setServerError(null);
    form.reset({
      name: member.name,
      email: member.email,
      employeeId: member.employeeId,
      departmentId: member.departmentId,
      designation: member.designation,
      phone: member.phone ?? '',
    });
    setDrawerOpen(true);
  };

  const handleOpenDelete = async (member: FacultyProfile) => {
    setDeleteTarget(member);
    setDeleteCascades(null);
    const counts = await api.getCascadeCounts('faculty', member.id);
    setDeleteCascades(counts);
  };

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faculty.filter((f) => {
      if (deptFilter !== 'ALL' && String(f.departmentId) !== deptFilter) return false;
      if (designationFilter !== 'ALL' && f.designation !== designationFilter) return false;
      if (statusFilter === 'ACTIVE' && f.isActive === false) return false;
      if (statusFilter === 'INACTIVE' && f.isActive !== false) return false;
      if (noCoursesOnly && (f.coursesCount ?? 0) > 0) return false;
      if (q) {
        const match =
          f.name.toLowerCase().includes(q) ||
          f.email.toLowerCase().includes(q) ||
          f.employeeId.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [faculty, deptFilter, designationFilter, statusFilter, noCoursesOnly, searchQuery]);

  const viewingAssignedCourses = useMemo(
    () => (viewingFaculty ? courses.filter((c) => c.facultyId === viewingFaculty.id) : []),
    [courses, viewingFaculty]
  );

  const columns: Array<ColumnDef<FacultyProfile>> = useMemo(
    () => [
      {
        id: 'name',
        header: 'Faculty',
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
        id: 'employeeId',
        header: 'Employee ID',
        sortable: true,
        accessor: (row) => row.employeeId,
        render: (row) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.employeeId}
          </span>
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
        id: 'designation',
        header: 'Designation',
        sortable: true,
        hideOnMobile: true,
        accessor: (row) => row.designation,
      },
      {
        id: 'courses',
        header: 'Courses',
        sortable: true,
        align: 'right',
        accessor: (row) => row.coursesCount ?? 0,
      },
      {
        id: 'studentsTaught',
        header: 'Students',
        sortable: true,
        align: 'right',
        accessor: (row) => row.studentsTaught ?? 0,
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
                setAssignCourseId('');
                setViewingFaculty(row);
              }}
              aria-label={`View ${row.name}`}
              title="View details"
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

  if (facultyQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load faculty</p>
        <p className="mt-1 text-sm text-muted">
          {facultyQuery.error instanceof Error
            ? facultyQuery.error.message
            : 'Please try again.'}
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" onClick={() => facultyQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <DataTable
        data={filteredFaculty}
        columns={columns}
        loading={facultyQuery.isLoading}
        rowClassName={(row) => (row.isActive === false ? 'opacity-55' : '')}
        toolbar={
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full lg:max-w-sm">
                <SearchInput
                  value={searchQuery}
                  onDebouncedChange={setSearchQuery}
                  placeholder="Search name, email, or employee ID..."
                  ariaLabel="Search faculty"
                />
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateDrawer}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add faculty
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All departments' },
                  ...departments.map((d) => ({ value: String(d.id), label: `${d.code} — ${d.name}` })),
                ]}
              />
              <Select
                label="Designation"
                value={designationFilter}
                onChange={(e) => setDesignationFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All designations' },
                  ...DESIGNATIONS.map((d) => ({ value: d, label: d })),
                ]}
              />
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All statuses' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
              />
              <div className="flex items-end pb-1">
                <Switch
                  label="No courses only"
                  checked={noCoursesOnly}
                  onChange={setNoCoursesOnly}
                />
              </div>
            </div>
          </Card>
        }
        emptyState={
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No faculty found"
            description="Adjust your filters or add a new faculty member."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateDrawer}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add faculty
              </Button>
            }
          />
        }
      />

      {/* Add / Edit Faculty Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        dirty={form.dirty}
        title={editingFaculty ? `Edit ${editingFaculty.name}` : 'Add New Faculty'}
        description={
          editingFaculty
            ? 'Update faculty member profile'
            : 'Creates a faculty profile and login account (default password: Faculty@123)'
        }
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" size="sm" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="faculty-form"
              variant="primary"
              size="sm"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editingFaculty ? 'Save changes' : 'Create faculty'}
            </Button>
          </div>
        }
      >
        <form id="faculty-form" onSubmit={form.handleSubmit} className="space-y-4">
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
              placeholder="e.g. Dr. Anirban Sengupta"
            />
          </FormField>

          <FormField
            label="Email"
            required
            error={form.errors.email}
            hint={
              editingFaculty
                ? 'Email is tied to login credentials and cannot be edited here.'
                : undefined
            }
          >
            <Input
              type="email"
              value={form.values.email}
              disabled={Boolean(editingFaculty)}
              onChange={(e) => form.setValue('email', e.target.value)}
              onBlur={() => form.handleBlur('email')}
              placeholder="faculty@gcelt.edu"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Employee ID" required error={form.errors.employeeId}>
              <Input
                value={form.values.employeeId}
                onChange={(e) =>
                  form.setValue('employeeId', e.target.value.toUpperCase())
                }
                onBlur={() => form.handleBlur('employeeId')}
                placeholder="FAC005"
              />
            </FormField>

            <FormField label="Department" required error={form.errors.departmentId}>
              <Select
                value={String(form.values.departmentId)}
                onChange={(e) => form.setValue('departmentId', Number(e.target.value))}
                options={departments.map((d) => ({
                  value: String(d.id),
                  label: `${d.code} — ${d.name}`,
                }))}
              />
            </FormField>
          </div>

          <FormField label="Designation" required error={form.errors.designation}>
            <Select
              value={form.values.designation}
              onChange={(e) => form.setValue('designation', e.target.value)}
              options={DESIGNATIONS.map((d) => ({ value: d, label: d }))}
            />
          </FormField>

          <FormField
            label="Phone"
            error={form.errors.phone}
            hint="10-digit Indian mobile number"
          >
            <Input
              value={form.values.phone ?? ''}
              onChange={(e) => form.setValue('phone', e.target.value)}
              onBlur={() => form.handleBlur('phone')}
              placeholder="9830011005"
            />
          </FormField>
        </form>
      </Drawer>

      {/* Faculty Detail & Workload Modal */}
      <Modal
        open={Boolean(viewingFaculty)}
        onClose={() => setViewingFaculty(null)}
        title="Faculty Profile & Workload"
        className="max-w-2xl"
      >
        {viewingFaculty && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <Avatar name={viewingFaculty.name} size="lg" />
                <div>
                  <h3 className="text-lg font-bold text-text">{viewingFaculty.name}</h3>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="info">{viewingFaculty.employeeId}</Badge>
                    <Badge variant="default">{viewingFaculty.designation}</Badge>
                    <Badge variant="default">
                      {deptMap.get(viewingFaculty.departmentId)?.code ?? ''}
                    </Badge>
                    <StatusBadge
                      status={viewingFaculty.isActive === false ? 'inactive' : 'active'}
                    />
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted">{viewingFaculty.email}</p>
            </div>

            {/* Workload bar */}
            <div className="rounded-xl border border-white/10 bg-panel-light/40 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-text">
                  Teaching Workload ({viewingAssignedCourses.length} courses,{' '}
                  {viewingFaculty.studentsTaught ?? 0} students)
                </span>
                <span className="text-muted">Guideline: max 5 courses</span>
              </div>
              <ProgressBar
                value={Math.min(100, Math.round((viewingAssignedCourses.length / 5) * 100))}
                showValue={false}
              />
            </div>

            {/* Assigned courses list */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Assigned Courses
              </h4>
              {viewingAssignedCourses.length === 0 ? (
                <p className="text-xs text-muted">No courses currently assigned.</p>
              ) : (
                <div className="space-y-2">
                  {viewingAssignedCourses.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-panel-light/40 p-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-primary">{c.code}</span>{' '}
                        &mdash; <strong className="text-text">{c.name}</strong>
                        <span className="ml-2 text-muted">(Sem {c.semester})</span>
                      </div>
                      <div className="flex items-center gap-3 text-muted">
                        <span>{c.enrolledCount ?? 0} students</span>
                        <span>Avg Att: {c.avgAttendance ?? 0}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick assign unassigned course */}
            <div className="border-t border-white/10 pt-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Assign a course
              </h4>
              {unassignedCourses.length === 0 ? (
                <p className="text-xs text-muted">All courses currently have a faculty assigned.</p>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[200px]">
                    <Select
                      aria-label="Select unassigned course"
                      value={assignCourseId}
                      onChange={(e) => setAssignCourseId(e.target.value)}
                      options={[
                        { value: '', label: 'Select an unassigned course...' },
                        ...unassignedCourses.map((c) => ({
                          value: String(c.id),
                          label: `${c.code} — ${c.name}`,
                        })),
                      ]}
                    />
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!assignCourseId}
                    loading={assignCourseMutation.isPending}
                    onClick={() => {
                      if (assignCourseId) {
                        assignCourseMutation.mutate({
                          courseId: Number(assignCourseId),
                          facultyId: viewingFaculty.id,
                        });
                      }
                    }}
                    leftIcon={<BookOpen className="h-3.5 w-3.5" />}
                  >
                    Assign
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="Reset faculty password?"
        message={`Reset the password for ${resetTarget?.name ?? ''} (${resetTarget?.email ?? ''}) back to the default temporary password?`}
        confirmLabel="Reset password"
        onConfirm={() => {
          if (resetTarget) resetPasswordMutation.mutate(resetTarget.userId);
        }}
        onCancel={() => setResetTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.isActive === false
            ? 'Activate faculty account?'
            : 'Deactivate faculty account?'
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

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        title="Delete faculty member?"
        description={`This will permanently remove ${deleteTarget?.name ?? ''} (${deleteTarget?.employeeId ?? ''}).`}
        confirmText={deleteTarget?.employeeId}
        cascadeSummary={
          deleteCascades
            ? `Their ${deleteCascades.courses} courses will become unassigned.`
            : 'Checking assigned courses...'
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

export default AdminFaculty;
