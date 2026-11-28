export type Role = 'ADMIN' | 'FACULTY' | 'STUDENT';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE';

export type ExamType = 'ASSIGNMENT' | 'INTERNAL' | 'MIDTERM' | 'FINAL';

export type NoticeAudience = 'ALL' | 'STUDENTS' | 'FACULTY';

export type NoticePriority = 'NORMAL' | 'IMPORTANT' | 'URGENT';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface Department {
  id: number;
  name: string;
  code: string;
}

export interface StudentProfile {
  id: number;
  userId: number;
  name: string;
  email: string;
  rollNo: string;
  departmentId: number;
  semester: number;
  batchYear: number;
  phone?: string;
  guardianName?: string;
  address?: string;
  dateOfBirth?: string;
  isActive?: boolean;
  attendancePercentage?: number;
  coursesCount?: number;
}

export interface FacultyProfile {
  id: number;
  userId: number;
  name: string;
  email: string;
  employeeId: string;
  departmentId: number;
  designation: string;
  phone?: string;
  isActive?: boolean;
  coursesCount?: number;
  studentsTaught?: number;
}

export interface Course {
  id: number;
  code: string;
  name: string;
  credits: number;
  semester: number;
  departmentId: number;
  facultyId?: number;
  enrolledCount?: number;
  avgAttendance?: number;
}

export interface Enrollment {
  id: number;
  studentId: number;
  courseId: number;
}

export interface AttendanceRecord {
  id: number;
  studentId: number;
  courseId: number;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
}

export interface MarkRecord {
  id: number;
  studentId: number;
  courseId: number;
  examType: ExamType;
  maxMarks: number;
  marksObtained: number;
  remarks?: string;
}

export interface Notice {
  id: number;
  title: string;
  body: string;
  audience: NoticeAudience;
  priority: NoticePriority;
  postedByName: string;
  createdAt: string; // ISO string
  publishAt?: string;
  expiresAt?: string;
}

export interface AuthSession {
  user: User;
  token: string;
  profileId: number;
}

export interface CourseAttendanceSummary {
  course: Course;
  total: number;
  present: number;
  absent: number;
  late: number;
  percentage: number;
}

export interface CourseMarksSummary {
  course: Course;
  marks: MarkRecord[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
}

export interface StudentDashboardData {
  student: StudentProfile;
  overallAttendance: number;
  courseAttendance: CourseAttendanceSummary[];
  marksSummary: CourseMarksSummary[];
  recentNotices: Notice[];
  cgpaEstimate: number;
}

export interface AdminStats {
  totalStudents: number;
  totalFaculty: number;
  totalCourses: number;
  totalDepartments: number;
  avgAttendance: number;
  noticesCount: number;
  attendanceByDepartment: Array<{ department: string; percentage: number }>;
  studentsBySemester: Array<{ semester: number; count: number }>;
  attendanceTrend: Array<{ date: string; percentage: number }>;
  lowAttendanceCount: number;
  unassignedCourses: number;
  studentsWithoutCourses: number;
  expiredNotices: number;
  recentActivity: AuditEntry[];
}

// ============================================================================
// Mutation Input Types
// ============================================================================

export interface CreateStudentInput {
  name: string;
  email: string;
  rollNo: string;
  departmentId: number;
  semester: number;
  batchYear: number;
  phone?: string;
  guardianName?: string;
  address?: string;
  dateOfBirth?: string;
}

export type UpdateStudentInput = Partial<CreateStudentInput> & {
  isActive?: boolean;
};

export interface CreateFacultyInput {
  name: string;
  email: string;
  employeeId: string;
  departmentId: number;
  designation: string;
  phone?: string;
}

export type UpdateFacultyInput = Partial<CreateFacultyInput> & {
  isActive?: boolean;
};

export interface CreateCourseInput {
  code: string;
  name: string;
  credits: number;
  semester: number;
  departmentId: number;
  facultyId?: number;
}

export type UpdateCourseInput = Partial<CreateCourseInput>;

export interface CreateNoticeInput {
  title: string;
  body: string;
  audience: NoticeAudience;
  priority: NoticePriority;
  postedByName?: string;
  publishAt?: string;
  expiresAt?: string;
}

export type UpdateNoticeInput = Partial<CreateNoticeInput>;

export interface AttendanceEntryInput {
  studentId: number;
  status: AttendanceStatus;
}

export interface MarkEntryInput {
  studentId: number;
  marksObtained: number;
  remarks?: string;
}

// ============================================================================
// Faculty Dashboard, Course Overview & Audit Types
// ============================================================================

export interface AuditLogEntry {
  id: number;
  userId: number;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  entity: 'Attendance' | 'Mark' | string;
  entityId?: number;
  details: string;
  createdAt: string;
}

export interface AuditEntry {
  id: number;
  userId: number;
  userName: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  entity: string;
  entityId?: number;
  details: string;
  createdAt: string;
}

export interface BulkEnrollFilter {
  departmentId?: number;
  semester?: number;
}

export interface ImportStudentsResult {
  created: number;
  skipped: Array<{ row: number; reason: string }>;
}

export interface CascadeCounts {
  enrollments: number;
  attendance: number;
  marks: number;
  courses: number;
}

export interface SaveMetadata {
  lastUpdatedAt: string;
  lastUpdatedBy: string;
}

export interface FacultyCourseStat {
  course: Course;
  studentCount: number;
  avgAttendance: number;
  avgMarksPercentage: number;
}

export interface PendingMarksItem {
  course: Course;
  examType: ExamType;
  missingCount: number;
}

export interface AtRiskStudentItem {
  student: StudentProfile;
  course: Course;
  attendancePercentage: number;
}

export interface MarksDistributionBucket {
  range: string;
  count: number;
}

export interface FacultyDashboardData {
  faculty: FacultyProfile;
  totalCourses: number;
  totalStudents: number;
  avgAttendance: number;
  pendingAttendanceToday: Array<{ course: Course }>;
  pendingMarks: PendingMarksItem[];
  courseStats: FacultyCourseStat[];
  atRiskStudents: AtRiskStudentItem[];
  marksDistribution: MarksDistributionBucket[];
}

export interface CourseAttendanceHistoryItem {
  date: string;
  present: number;
  absent: number;
  late: number;
  total: number;
}

export interface CourseStudentOverview {
  student: StudentProfile;
  attendancePercentage: number;
  avgMarksPercentage: number;
}
