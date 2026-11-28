import type {
  AdminStats,
  AttendanceEntryInput,
  AttendanceRecord,
  AuditEntry,
  AuthSession,
  BulkEnrollFilter,
  CascadeCounts,
  Course,
  CourseAttendanceHistoryItem,
  CourseStudentOverview,
  CreateCourseInput,
  CreateFacultyInput,
  CreateNoticeInput,
  CreateStudentInput,
  Department,
  ExamType,
  FacultyDashboardData,
  FacultyProfile,
  ImportStudentsResult,
  MarkEntryInput,
  MarkRecord,
  Notice,
  NoticeAudience,
  SaveMetadata,
  StudentDashboardData,
  StudentProfile,
  UpdateCourseInput,
  UpdateFacultyInput,
  UpdateNoticeInput,
  UpdateStudentInput,
} from '@/types';

/**
 * Unified API contract implemented by the mock layer now and the real
 * Express + Prisma REST client later.
 */
export interface ApiClient {
  // AUTH
  login(email: string, password: string): Promise<AuthSession>;
  logout(): Promise<void>;

  // STUDENT
  getStudentDashboard(studentId: number): Promise<StudentDashboardData>;
  getStudentAttendance(studentId: number): Promise<AttendanceRecord[]>;
  getStudentMarks(studentId: number): Promise<MarkRecord[]>;
  getNotices(audience?: NoticeAudience): Promise<Notice[]>;

  // FACULTY
  getFacultyDashboard(facultyId: number): Promise<FacultyDashboardData>;
  getFacultyCourses(facultyId: number): Promise<Course[]>;
  getCourseStudents(courseId: number): Promise<StudentProfile[]>;
  getCourseOverview(courseId: number): Promise<CourseStudentOverview[]>;
  getCourseAttendance(courseId: number, date: string): Promise<AttendanceRecord[]>;
  getCourseAttendanceHistory(courseId: number): Promise<CourseAttendanceHistoryItem[]>;
  getCourseAttendanceMeta(courseId: number, date: string): Promise<SaveMetadata | null>;
  saveCourseAttendance(
    courseId: number,
    date: string,
    records: AttendanceEntryInput[]
  ): Promise<void>;
  getCourseMarks(courseId: number, examType: ExamType): Promise<MarkRecord[]>;
  getCourseMarksMeta(courseId: number, examType: ExamType): Promise<SaveMetadata | null>;
  saveCourseMarks(
    courseId: number,
    examType: ExamType,
    maxMarks: number,
    entries: MarkEntryInput[]
  ): Promise<void>;

  // ADMIN
  getAdminStats(): Promise<AdminStats>;
  listStudents(): Promise<StudentProfile[]>;
  createStudent(input: CreateStudentInput): Promise<StudentProfile>;
  updateStudent(id: number, input: UpdateStudentInput): Promise<StudentProfile>;
  deleteStudent(id: number): Promise<void>;

  listFaculty(): Promise<FacultyProfile[]>;
  createFaculty(input: CreateFacultyInput): Promise<FacultyProfile>;
  updateFaculty(id: number, input: UpdateFacultyInput): Promise<FacultyProfile>;
  deleteFaculty(id: number): Promise<void>;

  listCourses(): Promise<Course[]>;
  createCourse(input: CreateCourseInput): Promise<Course>;
  updateCourse(id: number, input: UpdateCourseInput): Promise<Course>;
  deleteCourse(id: number): Promise<void>;

  listNotices(): Promise<Notice[]>;
  createNotice(input: CreateNoticeInput): Promise<Notice>;
  updateNotice(id: number, input: UpdateNoticeInput): Promise<Notice>;
  deleteNotice(id: number): Promise<void>;

  listDepartments(): Promise<Department[]>;

  setUserActive(userId: number, isActive: boolean): Promise<void>;
  resetUserPassword(userId: number): Promise<{ temporaryPassword: string }>;
  getCourseEnrollments(courseId: number): Promise<StudentProfile[]>;
  setCourseEnrollments(courseId: number, studentIds: number[]): Promise<void>;
  bulkEnroll(courseId: number, filter: BulkEnrollFilter): Promise<{ added: number }>;
  importStudents(rows: CreateStudentInput[]): Promise<ImportStudentsResult>;
  listAuditLog(params?: { limit?: number; entity?: string }): Promise<AuditEntry[]>;
  getCascadeCounts(
    entity: 'student' | 'course' | 'faculty',
    id: number
  ): Promise<CascadeCounts>;
}
