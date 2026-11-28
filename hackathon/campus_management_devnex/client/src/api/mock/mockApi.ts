import { todayStr } from '@/lib/dates';
import { calcAttendancePercentage, calculateGrade } from '@/lib/utils';
import {
  courseFormSchema,
  facultyFormSchema,
  noticeFormSchema,
  studentFormSchema,
} from '@/lib/validators';
import type { ApiClient } from '@/api/types';
import { getDb, saveDb } from './db';
import type { MockDatabase } from './seedData';
import type {
  AdminStats,
  AtRiskStudentItem,
  AttendanceEntryInput,
  AttendanceRecord,
  AuditEntry,
  AuthSession,
  BulkEnrollFilter,
  CascadeCounts,
  Course,
  CourseAttendanceHistoryItem,
  CourseAttendanceSummary,
  CourseMarksSummary,
  CourseStudentOverview,
  CreateCourseInput,
  CreateFacultyInput,
  CreateNoticeInput,
  CreateStudentInput,
  Department,
  ExamType,
  FacultyCourseStat,
  FacultyDashboardData,
  FacultyProfile,
  ImportStudentsResult,
  MarkEntryInput,
  MarkRecord,
  MarksDistributionBucket,
  Notice,
  NoticeAudience,
  PendingMarksItem,
  SaveMetadata,
  StudentDashboardData,
  StudentProfile,
  UpdateCourseInput,
  UpdateFacultyInput,
  UpdateNoticeInput,
  UpdateStudentInput,
} from '@/types';

/**
 * Simulates realistic network latency (300 to 700 ms).
 */
function delay(): Promise<void> {
  const ms = 300 + Math.floor(Math.random() * 401);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nextId(items: Array<{ id: number }>): number {
  return items.length === 0 ? 1 : Math.max(...items.map((item) => item.id)) + 1;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeAttendancePercentage(records: AttendanceRecord[]): number {
  const present = records.filter((r) => r.status === 'PRESENT').length;
  const late = records.filter((r) => r.status === 'LATE').length;
  return calcAttendancePercentage(present, late, records.length);
}

function getCurrentSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('sms_session');
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

function assertFacultyCourseOwnership(db: MockDatabase, courseId: number): Course {
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    throw new Error('Course not found');
  }

  const session = getCurrentSession();
  if (session?.user.role === 'FACULTY' && course.facultyId !== session.profileId) {
    throw new Error('Forbidden: this course is not assigned to you');
  }
  if (session?.user.role === 'STUDENT') {
    throw new Error('Forbidden: faculty access required');
  }

  return course;
}

function appendAudit(
  db: MockDatabase,
  action: 'CREATE' | 'UPDATE' | 'DELETE',
  entity: string,
  details: string,
  entityId?: number
): void {
  const session = getCurrentSession();
  db.auditLogs.push({
    id: nextId(db.auditLogs),
    userId: session?.user.id ?? 0,
    action,
    entity,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
}

function mapAuditEntries(db: MockDatabase): AuditEntry[] {
  const userMap = new Map(db.users.map((u) => [u.id, u.name]));
  return [...db.auditLogs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((entry) => ({
      id: entry.id,
      userId: entry.userId,
      userName: userMap.get(entry.userId) ?? 'System Admin',
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      details: entry.details,
      createdAt: entry.createdAt,
    }));
}

function isNoticePublishedAndActive(notice: Notice, nowMs: number): boolean {
  if (notice.publishAt && new Date(notice.publishAt).getTime() > nowMs) {
    return false;
  }
  if (notice.expiresAt && new Date(notice.expiresAt).getTime() < nowMs) {
    return false;
  }
  return true;
}

export const mockApi: ApiClient = {
  // ==========================================================================
  // AUTH
  // ==========================================================================
  async login(email: string, password: string): Promise<AuthSession> {
    await delay();
    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!user || db.passwords[user.id] !== password) {
      throw new Error('Invalid email or password');
    }

    if (!user.isActive) {
      throw new Error('Account disabled');
    }

    let profileId = user.id;
    if (user.role === 'STUDENT') {
      const profile = db.students.find((s) => s.userId === user.id);
      if (!profile) throw new Error('Student profile not found');
      profileId = profile.id;
    } else if (user.role === 'FACULTY') {
      const profile = db.faculty.find((f) => f.userId === user.id);
      if (!profile) throw new Error('Faculty profile not found');
      profileId = profile.id;
    }

    return {
      user,
      token: `mock-jwt-${user.role.toLowerCase()}-${user.id}`,
      profileId,
    };
  },

  async logout(): Promise<void> {
    await delay();
  },

  // ==========================================================================
  // STUDENT
  // ==========================================================================
  async getStudentDashboard(studentId: number): Promise<StudentDashboardData> {
    await delay();
    const db = getDb();
    const student = db.students.find((s) => s.id === studentId);
    if (!student) {
      throw new Error('Student not found');
    }

    const studentEnrollments = db.enrollments.filter((e) => e.studentId === studentId);
    const enrolledCourses = studentEnrollments
      .map((e) => db.courses.find((c) => c.id === e.courseId))
      .filter((c): c is Course => Boolean(c));

    const allAttendance = db.attendance.filter((a) => a.studentId === studentId);
    const allMarks = db.marks.filter((m) => m.studentId === studentId);

    const courseAttendance: CourseAttendanceSummary[] = enrolledCourses.map((course) => {
      const records = allAttendance.filter((a) => a.courseId === course.id);
      const present = records.filter((r) => r.status === 'PRESENT').length;
      const absent = records.filter((r) => r.status === 'ABSENT').length;
      const late = records.filter((r) => r.status === 'LATE').length;
      return {
        course,
        total: records.length,
        present,
        absent,
        late,
        percentage: computeAttendancePercentage(records),
      };
    });

    const overallAttendance = computeAttendancePercentage(allAttendance);

    const marksSummary: CourseMarksSummary[] = enrolledCourses.map((course) => {
      const courseMarks = allMarks.filter((m) => m.courseId === course.id);
      const totalObtained = courseMarks.reduce((sum, m) => sum + m.marksObtained, 0);
      const totalMax = courseMarks.reduce((sum, m) => sum + m.maxMarks, 0);
      const percentage = totalMax > 0 ? roundOneDecimal((totalObtained / totalMax) * 100) : 0;
      return {
        course,
        marks: courseMarks,
        totalObtained,
        totalMax,
        percentage,
      };
    });

    const weighted = marksSummary.reduce(
      (acc, item) => {
        if (item.totalMax === 0) return acc;
        const { gradePoint } = calculateGrade(item.percentage);
        return {
          points: acc.points + gradePoint * item.course.credits,
          credits: acc.credits + item.course.credits,
        };
      },
      { points: 0, credits: 0 }
    );

    const cgpaEstimate =
      weighted.credits > 0 ? Math.round((weighted.points / weighted.credits) * 100) / 100 : 0;

    const nowMs = Date.now();
    const recentNotices = db.notices
      .filter(
        (n) =>
          (n.audience === 'ALL' || n.audience === 'STUDENTS') &&
          isNoticePublishedAndActive(n, nowMs)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    return {
      student,
      overallAttendance,
      courseAttendance,
      marksSummary,
      recentNotices,
      cgpaEstimate,
    };
  },

  async getStudentAttendance(studentId: number): Promise<AttendanceRecord[]> {
    await delay();
    const db = getDb();
    return db.attendance
      .filter((a) => a.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
  },

  async getStudentMarks(studentId: number): Promise<MarkRecord[]> {
    await delay();
    const db = getDb();
    return db.marks.filter((m) => m.studentId === studentId);
  },

  async getNotices(audience?: NoticeAudience): Promise<Notice[]> {
    await delay();
    const db = getDb();
    const nowMs = Date.now();
    const filtered = db.notices.filter((n) => {
      if (n.publishAt && new Date(n.publishAt).getTime() > nowMs) return false;
      if (!audience) return true;
      return n.audience === 'ALL' || n.audience === audience;
    });
    return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  // ==========================================================================
  // FACULTY
  // ==========================================================================
  async getFacultyDashboard(facultyId: number): Promise<FacultyDashboardData> {
    await delay();
    const db = getDb();
    const session = getCurrentSession();
    if (session?.user.role === 'FACULTY' && session.profileId !== facultyId) {
      throw new Error('Forbidden: cannot access another faculty dashboard');
    }

    const faculty = db.faculty.find((f) => f.id === facultyId);
    if (!faculty) {
      throw new Error('Faculty profile not found');
    }

    const assignedCourses = db.courses.filter((c) => c.facultyId === facultyId);
    const assignedCourseIds = new Set(assignedCourses.map((c) => c.id));
    const uniqueStudentIds = new Set<number>();

    const courseStats: FacultyCourseStat[] = [];
    const pendingAttendanceToday: Array<{ course: Course }> = [];
    const pendingMarks: PendingMarksItem[] = [];
    const atRiskStudents: AtRiskStudentItem[] = [];
    const distributionBuckets = [
      { range: '0-39', min: 0, max: 39.999, count: 0 },
      { range: '40-59', min: 40, max: 59.999, count: 0 },
      { range: '60-79', min: 60, max: 79.999, count: 0 },
      { range: '80-100', min: 80, max: 100.001, count: 0 },
    ];

    const today = todayStr();
    const examTypes: ExamType[] = ['ASSIGNMENT', 'INTERNAL', 'MIDTERM', 'FINAL'];

    for (const course of assignedCourses) {
      const enrolledIds = db.enrollments
        .filter((e) => e.courseId === course.id)
        .map((e) => e.studentId);
      const enrolledStudents = db.students.filter((s) => enrolledIds.includes(s.id));
      for (const s of enrolledStudents) uniqueStudentIds.add(s.id);

      const courseAttendance = db.attendance.filter((a) => a.courseId === course.id);
      const courseMarks = db.marks.filter((m) => m.courseId === course.id);

      const hasToday = courseAttendance.some((a) => a.date === today);
      if (!hasToday && enrolledStudents.length > 0) {
        pendingAttendanceToday.push({ course });
      }

      // Per-exam missing marks check
      for (const examType of examTypes) {
        const enteredStudentIds = new Set(
          courseMarks.filter((m) => m.examType === examType).map((m) => m.studentId)
        );
        const missingCount = enrolledStudents.filter(
          (s) => !enteredStudentIds.has(s.id)
        ).length;
        if (missingCount > 0) {
          pendingMarks.push({ course, examType, missingCount });
        }
      }

      let marksPctSum = 0;
      let marksStudentCount = 0;

      for (const student of enrolledStudents) {
        const studentAtt = courseAttendance.filter((a) => a.studentId === student.id);
        const attPct = computeAttendancePercentage(studentAtt);
        if (studentAtt.length > 0 && attPct < 75) {
          atRiskStudents.push({ student, course, attendancePercentage: attPct });
        }

        const studentMarks = courseMarks.filter((m) => m.studentId === student.id);
        const totalObt = studentMarks.reduce((sum, m) => sum + m.marksObtained, 0);
        const totalMax = studentMarks.reduce((sum, m) => sum + m.maxMarks, 0);
        if (totalMax > 0) {
          const pct = roundOneDecimal((totalObt / totalMax) * 100);
          marksPctSum += pct;
          marksStudentCount += 1;

          const bucket = distributionBuckets.find((b) => pct >= b.min && pct <= b.max);
          if (bucket) bucket.count += 1;
        }
      }

      courseStats.push({
        course,
        studentCount: enrolledStudents.length,
        avgAttendance: computeAttendancePercentage(courseAttendance),
        avgMarksPercentage:
          marksStudentCount > 0 ? roundOneDecimal(marksPctSum / marksStudentCount) : 0,
      });
    }

    const allAssignedAttendance = db.attendance.filter((a) =>
      assignedCourseIds.has(a.courseId)
    );
    const avgAttendance = computeAttendancePercentage(allAssignedAttendance);

    atRiskStudents.sort((a, b) => a.attendancePercentage - b.attendancePercentage);
    const marksDistribution: MarksDistributionBucket[] = distributionBuckets.map((b) => ({
      range: b.range,
      count: b.count,
    }));

    return {
      faculty,
      totalCourses: assignedCourses.length,
      totalStudents: uniqueStudentIds.size,
      avgAttendance,
      pendingAttendanceToday,
      pendingMarks,
      courseStats,
      atRiskStudents: atRiskStudents.slice(0, 10),
      marksDistribution,
    };
  },

  async getFacultyCourses(facultyId: number): Promise<Course[]> {
    await delay();
    const db = getDb();
    const session = getCurrentSession();
    if (session?.user.role === 'FACULTY' && session.profileId !== facultyId) {
      throw new Error('Forbidden: cannot view courses of another faculty member');
    }
    return db.courses.filter((c) => c.facultyId === facultyId);
  },

  async getCourseStudents(courseId: number): Promise<StudentProfile[]> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);
    const enrolledIds = new Set(
      db.enrollments.filter((e) => e.courseId === courseId).map((e) => e.studentId)
    );
    return db.students.filter((s) => enrolledIds.has(s.id));
  },

  async getCourseOverview(courseId: number): Promise<CourseStudentOverview[]> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);

    const enrolledIds = new Set(
      db.enrollments.filter((e) => e.courseId === courseId).map((e) => e.studentId)
    );
    const enrolledStudents = db.students.filter((s) => enrolledIds.has(s.id));

    return enrolledStudents.map((student) => {
      const attRecords = db.attendance.filter(
        (a) => a.courseId === courseId && a.studentId === student.id
      );
      const markRecords = db.marks.filter(
        (m) => m.courseId === courseId && m.studentId === student.id
      );
      const totalObtained = markRecords.reduce((sum, m) => sum + m.marksObtained, 0);
      const totalMax = markRecords.reduce((sum, m) => sum + m.maxMarks, 0);

      return {
        student,
        attendancePercentage: computeAttendancePercentage(attRecords),
        avgMarksPercentage:
          totalMax > 0 ? roundOneDecimal((totalObtained / totalMax) * 100) : 0,
      };
    });
  },

  async getCourseAttendance(courseId: number, date: string): Promise<AttendanceRecord[]> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);
    return db.attendance.filter((a) => a.courseId === courseId && a.date === date);
  },

  async getCourseAttendanceHistory(
    courseId: number
  ): Promise<CourseAttendanceHistoryItem[]> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);

    const byDate = new Map<string, AttendanceRecord[]>();
    for (const rec of db.attendance) {
      if (rec.courseId !== courseId) continue;
      const list = byDate.get(rec.date) ?? [];
      list.push(rec);
      byDate.set(rec.date, list);
    }

    return Array.from(byDate.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 30)
      .map(([date, list]) => ({
        date,
        present: list.filter((r) => r.status === 'PRESENT').length,
        absent: list.filter((r) => r.status === 'ABSENT').length,
        late: list.filter((r) => r.status === 'LATE').length,
        total: list.length,
      }));
  },

  async getCourseAttendanceMeta(
    courseId: number,
    date: string
  ): Promise<SaveMetadata | null> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);
    return db.attendanceMeta[`${courseId}:${date}`] ?? null;
  },

  async saveCourseAttendance(
    courseId: number,
    date: string,
    records: AttendanceEntryInput[]
  ): Promise<void> {
    await delay();
    if (!date.trim()) {
      throw new Error('Attendance date is required');
    }

    const db = getDb();
    const course = assertFacultyCourseOwnership(db, courseId);

    for (const entry of records) {
      const existing = db.attendance.find(
        (a) => a.courseId === courseId && a.studentId === entry.studentId && a.date === date
      );
      if (existing) {
        existing.status = entry.status;
      } else {
        db.attendance.push({
          id: nextId(db.attendance),
          studentId: entry.studentId,
          courseId,
          date,
          status: entry.status,
        });
      }
    }

    const session = getCurrentSession();
    const nowIso = new Date().toISOString();
    const actorName = session?.user.name ?? 'Faculty Member';

    db.attendanceMeta[`${courseId}:${date}`] = {
      lastUpdatedAt: nowIso,
      lastUpdatedBy: actorName,
    };

    db.auditLogs.push({
      id: nextId(db.auditLogs),
      userId: session?.user.id ?? 0,
      action: 'UPDATE',
      entity: 'Attendance',
      details: `Saved attendance for ${course.code} on ${date} (${records.length} students)`,
      createdAt: nowIso,
    });

    saveDb(db);
  },

  async getCourseMarks(courseId: number, examType: ExamType): Promise<MarkRecord[]> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);
    return db.marks.filter((m) => m.courseId === courseId && m.examType === examType);
  },

  async getCourseMarksMeta(
    courseId: number,
    examType: ExamType
  ): Promise<SaveMetadata | null> {
    await delay();
    const db = getDb();
    assertFacultyCourseOwnership(db, courseId);
    return db.marksMeta[`${courseId}:${examType}`] ?? null;
  },

  async saveCourseMarks(
    courseId: number,
    examType: ExamType,
    maxMarks: number,
    entries: MarkEntryInput[]
  ): Promise<void> {
    await delay();
    if (maxMarks <= 0) {
      throw new Error('maxMarks must be greater than 0');
    }

    for (const entry of entries) {
      if (entry.marksObtained < 0 || entry.marksObtained > maxMarks) {
        throw new Error(`Marks must be between 0 and ${maxMarks}`);
      }
    }

    const db = getDb();
    const course = assertFacultyCourseOwnership(db, courseId);

    for (const entry of entries) {
      const existing = db.marks.find(
        (m) =>
          m.courseId === courseId &&
          m.studentId === entry.studentId &&
          m.examType === examType
      );
      if (existing) {
        existing.maxMarks = maxMarks;
        existing.marksObtained = entry.marksObtained;
        existing.remarks = entry.remarks;
      } else {
        db.marks.push({
          id: nextId(db.marks),
          studentId: entry.studentId,
          courseId,
          examType,
          maxMarks,
          marksObtained: entry.marksObtained,
          remarks: entry.remarks,
        });
      }
    }

    const session = getCurrentSession();
    const nowIso = new Date().toISOString();
    const actorName = session?.user.name ?? 'Faculty Member';

    db.marksMeta[`${courseId}:${examType}`] = {
      lastUpdatedAt: nowIso,
      lastUpdatedBy: actorName,
    };

    db.auditLogs.push({
      id: nextId(db.auditLogs),
      userId: session?.user.id ?? 0,
      action: 'UPDATE',
      entity: 'Mark',
      details: `Saved ${examType} marks (/${maxMarks}) for ${course.code} (${entries.length} entries)`,
      createdAt: nowIso,
    });

    saveDb(db);
  },

  // ==========================================================================
  // ADMIN
  // ==========================================================================
  async getAdminStats(): Promise<AdminStats> {
    await delay();
    const db = getDb();
    const nowMs = Date.now();

    const avgAttendance = computeAttendancePercentage(db.attendance);

    const attendanceByDepartment = db.departments.map((dept) => {
      const deptStudentIds = new Set(
        db.students.filter((s) => s.departmentId === dept.id).map((s) => s.id)
      );
      const deptRecords = db.attendance.filter((a) => deptStudentIds.has(a.studentId));
      return {
        department: dept.code,
        percentage: computeAttendancePercentage(deptRecords),
      };
    });

    const semesterCounts = new Map<number, number>();
    let lowAttendanceCount = 0;
    let studentsWithoutCourses = 0;

    for (const student of db.students) {
      semesterCounts.set(student.semester, (semesterCounts.get(student.semester) ?? 0) + 1);

      const enrolledCount = db.enrollments.filter((e) => e.studentId === student.id).length;
      if (enrolledCount === 0) studentsWithoutCourses += 1;

      const records = db.attendance.filter((a) => a.studentId === student.id);
      if (records.length > 0 && computeAttendancePercentage(records) < 75) {
        lowAttendanceCount += 1;
      }
    }

    const studentsBySemester = Array.from(semesterCounts.entries())
      .sort(([a], [b]) => a - b)
      .map(([semester, count]) => ({ semester, count }));

    // Last 14 distinct recorded dates sorted oldest -> newest
    const recordsByDate = new Map<string, AttendanceRecord[]>();
    for (const rec of db.attendance) {
      const list = recordsByDate.get(rec.date) ?? [];
      list.push(rec);
      recordsByDate.set(rec.date, list);
    }

    const attendanceTrend = Array.from(recordsByDate.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 14)
      .reverse()
      .map(([date, list]) => ({
        date,
        percentage: computeAttendancePercentage(list),
      }));

    const unassignedCourses = db.courses.filter((c) => !c.facultyId).length;
    const expiredNotices = db.notices.filter(
      (n) => n.expiresAt && new Date(n.expiresAt).getTime() < nowMs
    ).length;
    const activeNoticesCount = db.notices.filter((n) =>
      isNoticePublishedAndActive(n, nowMs)
    ).length;

    return {
      totalStudents: db.students.length,
      totalFaculty: db.faculty.length,
      totalCourses: db.courses.length,
      totalDepartments: db.departments.length,
      avgAttendance,
      noticesCount: activeNoticesCount,
      attendanceByDepartment,
      studentsBySemester,
      attendanceTrend,
      lowAttendanceCount,
      unassignedCourses,
      studentsWithoutCourses,
      expiredNotices,
      recentActivity: mapAuditEntries(db).slice(0, 8),
    };
  },

  async listStudents(): Promise<StudentProfile[]> {
    await delay();
    const db = getDb();
    const userMap = new Map(db.users.map((u) => [u.id, u]));

    return db.students.map((student) => {
      const records = db.attendance.filter((a) => a.studentId === student.id);
      const coursesCount = db.enrollments.filter((e) => e.studentId === student.id).length;
      const user = userMap.get(student.userId);
      return {
        ...student,
        isActive: user?.isActive ?? true,
        attendancePercentage: computeAttendancePercentage(records),
        coursesCount,
      };
    });
  },

  async createStudent(input: CreateStudentInput): Promise<StudentProfile> {
    await delay();
    const db = getDb();

    const parsed = studentFormSchema.safeParse({
      ...input,
      phone: input.phone ?? '',
      guardianName: input.guardianName ?? '',
      dateOfBirth: input.dateOfBirth ?? '',
      address: input.address ?? '',
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid student details');
    }

    if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
      throw new Error('Selected department does not exist');
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const normalizedRoll = parsed.data.rollNo.trim().toUpperCase();

    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Email already in use');
    }

    if (db.students.some((s) => s.rollNo.toUpperCase() === normalizedRoll)) {
      throw new Error('Roll number already exists');
    }

    const userId = nextId(db.users);
    db.users.push({
      id: userId,
      name: parsed.data.name,
      email: normalizedEmail,
      role: 'STUDENT',
      isActive: true,
    });
    db.passwords[userId] = 'Student@123';

    const student: StudentProfile = {
      id: nextId(db.students),
      userId,
      name: parsed.data.name,
      email: normalizedEmail,
      rollNo: normalizedRoll,
      departmentId: parsed.data.departmentId,
      semester: parsed.data.semester,
      batchYear: parsed.data.batchYear,
      phone: parsed.data.phone || undefined,
      guardianName: parsed.data.guardianName || undefined,
      address: parsed.data.address || undefined,
      dateOfBirth: parsed.data.dateOfBirth || undefined,
    };
    db.students.push(student);

    appendAudit(
      db,
      'CREATE',
      'Student',
      `Created student ${student.name} (${student.rollNo})`,
      student.id
    );
    saveDb(db);
    return {
      ...student,
      isActive: true,
      attendancePercentage: 0,
      coursesCount: 0,
    };
  },

  async updateStudent(id: number, input: UpdateStudentInput): Promise<StudentProfile> {
    await delay();
    const db = getDb();
    const student = db.students.find((s) => s.id === id);
    if (!student) {
      throw new Error('Student not found');
    }

    const merged = {
      name: input.name ?? student.name,
      email: input.email ?? student.email,
      rollNo: input.rollNo ?? student.rollNo,
      departmentId: input.departmentId ?? student.departmentId,
      semester: input.semester ?? student.semester,
      batchYear: input.batchYear ?? student.batchYear,
      phone: input.phone !== undefined ? input.phone : (student.phone ?? ''),
      guardianName:
        input.guardianName !== undefined ? input.guardianName : (student.guardianName ?? ''),
      dateOfBirth:
        input.dateOfBirth !== undefined ? input.dateOfBirth : (student.dateOfBirth ?? ''),
      address: input.address !== undefined ? input.address : (student.address ?? ''),
    };

    const parsed = studentFormSchema.safeParse(merged);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid student details');
    }

    if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
      throw new Error('Selected department does not exist');
    }

    const user = db.users.find((u) => u.id === student.userId);
    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const normalizedRoll = parsed.data.rollNo.trim().toUpperCase();

    if (
      db.users.some((u) => u.id !== student.userId && u.email.toLowerCase() === normalizedEmail)
    ) {
      throw new Error('Email already in use');
    }

    if (db.students.some((s) => s.id !== id && s.rollNo.toUpperCase() === normalizedRoll)) {
      throw new Error('Roll number already exists');
    }

    student.name = parsed.data.name;
    student.email = normalizedEmail;
    student.rollNo = normalizedRoll;
    student.departmentId = parsed.data.departmentId;
    student.semester = parsed.data.semester;
    student.batchYear = parsed.data.batchYear;
    student.phone = parsed.data.phone || undefined;
    student.guardianName = parsed.data.guardianName || undefined;
    student.dateOfBirth = parsed.data.dateOfBirth || undefined;
    student.address = parsed.data.address || undefined;

    if (user) {
      user.name = student.name;
      user.email = normalizedEmail;
      if (input.isActive !== undefined) user.isActive = input.isActive;
    }

    appendAudit(
      db,
      'UPDATE',
      'Student',
      `Updated student ${student.name} (${student.rollNo})`,
      student.id
    );
    saveDb(db);

    const records = db.attendance.filter((a) => a.studentId === student.id);
    const coursesCount = db.enrollments.filter((e) => e.studentId === student.id).length;
    return {
      ...student,
      isActive: user?.isActive ?? true,
      attendancePercentage: computeAttendancePercentage(records),
      coursesCount,
    };
  },

  async deleteStudent(id: number): Promise<void> {
    await delay();
    const db = getDb();
    const student = db.students.find((s) => s.id === id);
    if (!student) {
      throw new Error('Student not found');
    }

    db.students = db.students.filter((s) => s.id !== id);
    db.users = db.users.filter((u) => u.id !== student.userId);
    delete db.passwords[student.userId];
    db.enrollments = db.enrollments.filter((e) => e.studentId !== id);
    db.attendance = db.attendance.filter((a) => a.studentId !== id);
    db.marks = db.marks.filter((m) => m.studentId !== id);

    appendAudit(
      db,
      'DELETE',
      'Student',
      `Deleted student ${student.name} (${student.rollNo})`,
      id
    );
    saveDb(db);
  },

  async listFaculty(): Promise<FacultyProfile[]> {
    await delay();
    const db = getDb();
    const userMap = new Map(db.users.map((u) => [u.id, u]));

    return db.faculty.map((member) => {
      const assignedCourses = db.courses.filter((c) => c.facultyId === member.id);
      const assignedCourseIds = new Set(assignedCourses.map((c) => c.id));
      const distinctStudents = new Set(
        db.enrollments.filter((e) => assignedCourseIds.has(e.courseId)).map((e) => e.studentId)
      );
      const user = userMap.get(member.userId);

      return {
        ...member,
        isActive: user?.isActive ?? true,
        coursesCount: assignedCourses.length,
        studentsTaught: distinctStudents.size,
      };
    });
  },

  async createFaculty(input: CreateFacultyInput): Promise<FacultyProfile> {
    await delay();
    const db = getDb();

    const parsed = facultyFormSchema.safeParse({
      ...input,
      phone: input.phone ?? '',
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid faculty details');
    }

    if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
      throw new Error('Selected department does not exist');
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const normalizedEmpId = parsed.data.employeeId.trim().toUpperCase();

    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Email already in use');
    }

    if (db.faculty.some((f) => f.employeeId.toUpperCase() === normalizedEmpId)) {
      throw new Error('Employee ID already exists');
    }

    const userId = nextId(db.users);
    db.users.push({
      id: userId,
      name: parsed.data.name,
      email: normalizedEmail,
      role: 'FACULTY',
      isActive: true,
    });
    db.passwords[userId] = 'Faculty@123';

    const facultyProfile: FacultyProfile = {
      id: nextId(db.faculty),
      userId,
      name: parsed.data.name,
      email: normalizedEmail,
      employeeId: normalizedEmpId,
      departmentId: parsed.data.departmentId,
      designation: parsed.data.designation,
      phone: parsed.data.phone || undefined,
    };
    db.faculty.push(facultyProfile);

    appendAudit(
      db,
      'CREATE',
      'Faculty',
      `Created faculty ${facultyProfile.name} (${facultyProfile.employeeId})`,
      facultyProfile.id
    );
    saveDb(db);
    return { ...facultyProfile, isActive: true, coursesCount: 0, studentsTaught: 0 };
  },

  async updateFaculty(id: number, input: UpdateFacultyInput): Promise<FacultyProfile> {
    await delay();
    const db = getDb();
    const member = db.faculty.find((f) => f.id === id);
    if (!member) {
      throw new Error('Faculty member not found');
    }

    const merged = {
      name: input.name ?? member.name,
      email: input.email ?? member.email,
      employeeId: input.employeeId ?? member.employeeId,
      departmentId: input.departmentId ?? member.departmentId,
      designation: input.designation ?? member.designation,
      phone: input.phone !== undefined ? input.phone : (member.phone ?? ''),
    };

    const parsed = facultyFormSchema.safeParse(merged);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid faculty details');
    }

    if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
      throw new Error('Selected department does not exist');
    }

    const user = db.users.find((u) => u.id === member.userId);
    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const normalizedEmpId = parsed.data.employeeId.trim().toUpperCase();

    if (
      db.users.some((u) => u.id !== member.userId && u.email.toLowerCase() === normalizedEmail)
    ) {
      throw new Error('Email already in use');
    }

    if (db.faculty.some((f) => f.id !== id && f.employeeId.toUpperCase() === normalizedEmpId)) {
      throw new Error('Employee ID already exists');
    }

    member.name = parsed.data.name;
    member.email = normalizedEmail;
    member.employeeId = normalizedEmpId;
    member.departmentId = parsed.data.departmentId;
    member.designation = parsed.data.designation;
    member.phone = parsed.data.phone || undefined;

    if (user) {
      user.name = member.name;
      user.email = normalizedEmail;
      if (input.isActive !== undefined) user.isActive = input.isActive;
    }

    appendAudit(
      db,
      'UPDATE',
      'Faculty',
      `Updated faculty ${member.name} (${member.employeeId})`,
      member.id
    );
    saveDb(db);

    const assignedCourses = db.courses.filter((c) => c.facultyId === member.id);
    const assignedIds = new Set(assignedCourses.map((c) => c.id));
    const studentsTaught = new Set(
      db.enrollments.filter((e) => assignedIds.has(e.courseId)).map((e) => e.studentId)
    ).size;

    return {
      ...member,
      isActive: user?.isActive ?? true,
      coursesCount: assignedCourses.length,
      studentsTaught,
    };
  },

  async deleteFaculty(id: number): Promise<void> {
    await delay();
    const db = getDb();
    const member = db.faculty.find((f) => f.id === id);
    if (!member) {
      throw new Error('Faculty member not found');
    }

    db.faculty = db.faculty.filter((f) => f.id !== id);
    db.users = db.users.filter((u) => u.id !== member.userId);
    delete db.passwords[member.userId];
    db.courses = db.courses.map((c) =>
      c.facultyId === id ? { ...c, facultyId: undefined } : c
    );

    appendAudit(
      db,
      'DELETE',
      'Faculty',
      `Deleted faculty ${member.name} (${member.employeeId})`,
      id
    );
    saveDb(db);
  },

  async listCourses(): Promise<Course[]> {
    await delay();
    const db = getDb();
    return db.courses.map((course) => {
      const enrolledCount = db.enrollments.filter((e) => e.courseId === course.id).length;
      const records = db.attendance.filter((a) => a.courseId === course.id);
      return {
        ...course,
        enrolledCount,
        avgAttendance: computeAttendancePercentage(records),
      };
    });
  },

  async createCourse(input: CreateCourseInput): Promise<Course> {
    await delay();
    const db = getDb();

    const parsed = courseFormSchema.safeParse({
      ...input,
      facultyId: input.facultyId ? String(input.facultyId) : '',
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid course details');
    }

    if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
      throw new Error('Selected department does not exist');
    }

    const normalizedCode = parsed.data.code.trim().toUpperCase();
    if (db.courses.some((c) => c.code.toUpperCase() === normalizedCode)) {
      throw new Error('Course code already exists');
    }

    const course: Course = {
      id: nextId(db.courses),
      code: normalizedCode,
      name: parsed.data.name,
      credits: parsed.data.credits,
      semester: parsed.data.semester,
      departmentId: parsed.data.departmentId,
      facultyId: input.facultyId,
    };
    db.courses.push(course);

    appendAudit(
      db,
      'CREATE',
      'Course',
      `Created course ${course.code} — ${course.name}`,
      course.id
    );
    saveDb(db);
    return { ...course, enrolledCount: 0, avgAttendance: 0 };
  },

  async updateCourse(id: number, input: UpdateCourseInput): Promise<Course> {
    await delay();
    const db = getDb();
    const course = db.courses.find((c) => c.id === id);
    if (!course) {
      throw new Error('Course not found');
    }

    const nextFacultyId = 'facultyId' in input ? input.facultyId : course.facultyId;

    const parsed = courseFormSchema.safeParse({
      code: input.code ?? course.code,
      name: input.name ?? course.name,
      credits: input.credits ?? course.credits,
      semester: input.semester ?? course.semester,
      departmentId: input.departmentId ?? course.departmentId,
      facultyId: nextFacultyId ? String(nextFacultyId) : '',
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid course details');
    }

    if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
      throw new Error('Selected department does not exist');
    }

    const normalizedCode = parsed.data.code.trim().toUpperCase();
    if (db.courses.some((c) => c.id !== id && c.code.toUpperCase() === normalizedCode)) {
      throw new Error('Course code already exists');
    }

    course.code = normalizedCode;
    course.name = parsed.data.name;
    course.credits = parsed.data.credits;
    course.semester = parsed.data.semester;
    course.departmentId = parsed.data.departmentId;
    course.facultyId = nextFacultyId;

    appendAudit(
      db,
      'UPDATE',
      'Course',
      `Updated course ${course.code} — ${course.name}`,
      course.id
    );
    saveDb(db);

    const enrolledCount = db.enrollments.filter((e) => e.courseId === course.id).length;
    const records = db.attendance.filter((a) => a.courseId === course.id);
    return {
      ...course,
      enrolledCount,
      avgAttendance: computeAttendancePercentage(records),
    };
  },

  async deleteCourse(id: number): Promise<void> {
    await delay();
    const db = getDb();
    const course = db.courses.find((c) => c.id === id);
    if (!course) {
      throw new Error('Course not found');
    }

    db.courses = db.courses.filter((c) => c.id !== id);
    db.enrollments = db.enrollments.filter((e) => e.courseId !== id);
    db.attendance = db.attendance.filter((a) => a.courseId !== id);
    db.marks = db.marks.filter((m) => m.courseId !== id);

    appendAudit(
      db,
      'DELETE',
      'Course',
      `Deleted course ${course.code} — ${course.name}`,
      id
    );
    saveDb(db);
  },

  async listNotices(): Promise<Notice[]> {
    await delay();
    return [...getDb().notices].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createNotice(input: CreateNoticeInput): Promise<Notice> {
    await delay();
    const parsed = noticeFormSchema.safeParse({
      title: input.title,
      body: input.body,
      audience: input.audience,
      priority: input.priority,
      publishAt: input.publishAt ?? '',
      expiresAt: input.expiresAt ?? '',
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid notice details');
    }

    const db = getDb();
    const session = getCurrentSession();
    const notice: Notice = {
      id: nextId(db.notices),
      title: parsed.data.title,
      body: parsed.data.body,
      audience: parsed.data.audience,
      priority: parsed.data.priority,
      postedByName:
        input.postedByName?.trim() || session?.user.name || 'Dr. Subhajit Chatterjee',
      createdAt: new Date().toISOString(),
      publishAt: parsed.data.publishAt || undefined,
      expiresAt: parsed.data.expiresAt || undefined,
    };
    db.notices.unshift(notice);

    appendAudit(
      db,
      'CREATE',
      'Notice',
      `Posted ${notice.priority} notice "${notice.title}" (${notice.audience})`,
      notice.id
    );
    saveDb(db);
    return notice;
  },

  async updateNotice(id: number, input: UpdateNoticeInput): Promise<Notice> {
    await delay();
    const db = getDb();
    const notice = db.notices.find((n) => n.id === id);
    if (!notice) {
      throw new Error('Notice not found');
    }

    const merged = {
      title: input.title ?? notice.title,
      body: input.body ?? notice.body,
      audience: input.audience ?? notice.audience,
      priority: input.priority ?? notice.priority,
      publishAt: input.publishAt !== undefined ? input.publishAt : (notice.publishAt ?? ''),
      expiresAt: input.expiresAt !== undefined ? input.expiresAt : (notice.expiresAt ?? ''),
    };

    const parsed = noticeFormSchema.safeParse(merged);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Invalid notice details');
    }

    notice.title = parsed.data.title;
    notice.body = parsed.data.body;
    notice.audience = parsed.data.audience;
    notice.priority = parsed.data.priority;
    notice.publishAt = parsed.data.publishAt || undefined;
    notice.expiresAt = parsed.data.expiresAt || undefined;

    appendAudit(
      db,
      'UPDATE',
      'Notice',
      `Updated notice "${notice.title}"`,
      notice.id
    );
    saveDb(db);
    return notice;
  },

  async deleteNotice(id: number): Promise<void> {
    await delay();
    const db = getDb();
    const notice = db.notices.find((n) => n.id === id);
    if (!notice) {
      throw new Error('Notice not found');
    }
    db.notices = db.notices.filter((n) => n.id !== id);

    appendAudit(db, 'DELETE', 'Notice', `Deleted notice "${notice.title}"`, id);
    saveDb(db);
  },

  async listDepartments(): Promise<Department[]> {
    await delay();
    return [...getDb().departments];
  },

  async setUserActive(userId: number, isActive: boolean): Promise<void> {
    await delay();
    const session = getCurrentSession();
    if (session?.user.id === userId && !isActive) {
      throw new Error('You cannot deactivate your own account');
    }

    const db = getDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      throw new Error('User not found');
    }

    user.isActive = isActive;
    appendAudit(
      db,
      'UPDATE',
      'User',
      `${isActive ? 'Activated' : 'Deactivated'} ${user.role.toLowerCase()} account ${user.name}`,
      userId
    );
    saveDb(db);
  },

  async resetUserPassword(userId: number): Promise<{ temporaryPassword: string }> {
    await delay();
    const db = getDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      throw new Error('User not found');
    }

    const temporaryPassword =
      user.role === 'ADMIN'
        ? 'Admin@123'
        : user.role === 'FACULTY'
          ? 'Faculty@123'
          : 'Student@123';

    db.passwords[userId] = temporaryPassword;

    appendAudit(
      db,
      'UPDATE',
      'User',
      `Reset password for ${user.name} (${user.email})`,
      userId
    );
    saveDb(db);
    return { temporaryPassword };
  },

  async getCourseEnrollments(courseId: number): Promise<StudentProfile[]> {
    await delay();
    const db = getDb();
    if (!db.courses.some((c) => c.id === courseId)) {
      throw new Error('Course not found');
    }
    const enrolledIds = new Set(
      db.enrollments.filter((e) => e.courseId === courseId).map((e) => e.studentId)
    );
    return db.students.filter((s) => enrolledIds.has(s.id));
  },

  async setCourseEnrollments(courseId: number, studentIds: number[]): Promise<void> {
    await delay();
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) {
      throw new Error('Course not found');
    }

    const desiredSet = new Set(studentIds);
    const currentSet = new Set(
      db.enrollments.filter((e) => e.courseId === courseId).map((e) => e.studentId)
    );

    const removedIds = Array.from(currentSet).filter((id) => !desiredSet.has(id));
    const addedIds = Array.from(desiredSet).filter((id) => !currentSet.has(id));

    if (removedIds.length > 0) {
      const removedSet = new Set(removedIds);
      db.enrollments = db.enrollments.filter(
        (e) => !(e.courseId === courseId && removedSet.has(e.studentId))
      );
      db.attendance = db.attendance.filter(
        (a) => !(a.courseId === courseId && removedSet.has(a.studentId))
      );
      db.marks = db.marks.filter(
        (m) => !(m.courseId === courseId && removedSet.has(m.studentId))
      );
    }

    for (const studentId of addedIds) {
      if (db.students.some((s) => s.id === studentId)) {
        db.enrollments.push({
          id: nextId(db.enrollments),
          studentId,
          courseId,
        });
      }
    }

    appendAudit(
      db,
      'UPDATE',
      'Enrollment',
      `Updated ${course.code} enrollments (+${addedIds.length}, -${removedIds.length})`,
      courseId
    );
    saveDb(db);
  },

  async bulkEnroll(
    courseId: number,
    filter: BulkEnrollFilter
  ): Promise<{ added: number }> {
    await delay();
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) {
      throw new Error('Course not found');
    }

    const currentSet = new Set(
      db.enrollments.filter((e) => e.courseId === courseId).map((e) => e.studentId)
    );

    const matching = db.students.filter((s) => {
      if (filter.departmentId !== undefined && s.departmentId !== filter.departmentId) {
        return false;
      }
      if (filter.semester !== undefined && s.semester !== filter.semester) {
        return false;
      }
      return !currentSet.has(s.id);
    });

    for (const student of matching) {
      db.enrollments.push({
        id: nextId(db.enrollments),
        studentId: student.id,
        courseId,
      });
    }

    if (matching.length > 0) {
      appendAudit(
        db,
        'CREATE',
        'Enrollment',
        `Bulk enrolled ${matching.length} students into ${course.code}`,
        courseId
      );
      saveDb(db);
    }

    return { added: matching.length };
  },

  async importStudents(rows: CreateStudentInput[]): Promise<ImportStudentsResult> {
    await delay();
    const db = getDb();
    let created = 0;
    const skipped: Array<{ row: number; reason: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const input = rows[i];
      const rowNum = i + 1;

      const parsed = studentFormSchema.safeParse({
        ...input,
        phone: input.phone ?? '',
        guardianName: input.guardianName ?? '',
        dateOfBirth: input.dateOfBirth ?? '',
        address: input.address ?? '',
      });

      if (!parsed.success) {
        skipped.push({
          row: rowNum,
          reason: parsed.error.issues[0]?.message || 'Validation failed',
        });
        continue;
      }

      if (!db.departments.some((d) => d.id === parsed.data.departmentId)) {
        skipped.push({ row: rowNum, reason: 'Department does not exist' });
        continue;
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const normalizedRoll = parsed.data.rollNo.trim().toUpperCase();

      if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        skipped.push({ row: rowNum, reason: `Duplicate email (${normalizedEmail})` });
        continue;
      }

      if (db.students.some((s) => s.rollNo.toUpperCase() === normalizedRoll)) {
        skipped.push({ row: rowNum, reason: `Duplicate roll number (${normalizedRoll})` });
        continue;
      }

      const userId = nextId(db.users);
      db.users.push({
        id: userId,
        name: parsed.data.name,
        email: normalizedEmail,
        role: 'STUDENT',
        isActive: true,
      });
      db.passwords[userId] = 'Student@123';

      db.students.push({
        id: nextId(db.students),
        userId,
        name: parsed.data.name,
        email: normalizedEmail,
        rollNo: normalizedRoll,
        departmentId: parsed.data.departmentId,
        semester: parsed.data.semester,
        batchYear: parsed.data.batchYear,
        phone: parsed.data.phone || undefined,
        guardianName: parsed.data.guardianName || undefined,
        dateOfBirth: parsed.data.dateOfBirth || undefined,
        address: parsed.data.address || undefined,
      });
      created += 1;
    }

    if (created > 0) {
      appendAudit(
        db,
        'CREATE',
        'Student',
        `Imported ${created} students via CSV (${skipped.length} skipped)`
      );
      saveDb(db);
    }

    return { created, skipped };
  },

  async listAuditLog(params?: { limit?: number; entity?: string }): Promise<AuditEntry[]> {
    await delay();
    const db = getDb();
    let entries = mapAuditEntries(db);

    if (params?.entity && params.entity !== 'ALL') {
      entries = entries.filter((e) => e.entity === params.entity);
    }

    if (params?.limit !== undefined && params.limit > 0) {
      entries = entries.slice(0, params.limit);
    }

    return entries;
  },

  async getCascadeCounts(
    entity: 'student' | 'course' | 'faculty',
    id: number
  ): Promise<CascadeCounts> {
    await delay();
    const db = getDb();

    if (entity === 'student') {
      return {
        enrollments: db.enrollments.filter((e) => e.studentId === id).length,
        attendance: db.attendance.filter((a) => a.studentId === id).length,
        marks: db.marks.filter((m) => m.studentId === id).length,
        courses: 0,
      };
    }

    if (entity === 'course') {
      return {
        enrollments: db.enrollments.filter((e) => e.courseId === id).length,
        attendance: db.attendance.filter((a) => a.courseId === id).length,
        marks: db.marks.filter((m) => m.courseId === id).length,
        courses: 0,
      };
    }

    return {
      enrollments: 0,
      attendance: 0,
      marks: 0,
      courses: db.courses.filter((c) => c.facultyId === id).length,
    };
  },
};
