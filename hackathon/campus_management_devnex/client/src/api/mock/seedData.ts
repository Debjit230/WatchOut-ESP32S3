import type {
  AttendanceRecord,
  AttendanceStatus,
  AuditLogEntry,
  Course,
  Department,
  Enrollment,
  ExamType,
  FacultyProfile,
  MarkRecord,
  Notice,
  SaveMetadata,
  StudentProfile,
  User,
} from '@/types';

export interface MockDatabase {
  users: User[];
  passwords: Record<number, string>;
  departments: Department[];
  students: StudentProfile[];
  faculty: FacultyProfile[];
  courses: Course[];
  enrollments: Enrollment[];
  attendance: AttendanceRecord[];
  marks: MarkRecord[];
  notices: Notice[];
  auditLogs: AuditLogEntry[];
  attendanceMeta: Record<string, SaveMetadata>;
  marksMeta: Record<string, SaveMetadata>;
}

/**
 * Deterministic Mulberry32 PRNG so seed data is identical on every run.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns the last `count` weekday YYYY-MM-DD strings ending on the reference date.
 */
function getLastWeekdays(count: number, referenceIsoDate: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${referenceIsoDate}T00:00:00.000Z`);

  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return dates.reverse();
}

export function createSeedDatabase(): MockDatabase {
  const rand = createSeededRandom(20261126);

  // 1. Departments
  const departments: Department[] = [
    { id: 1, name: 'Computer Science & Engineering', code: 'CSE' },
    { id: 2, name: 'Leather Technology', code: 'LT' },
    { id: 3, name: 'Footwear Technology', code: 'FT' },
  ];

  // 2. Users & Passwords
  const users: User[] = [];
  const passwords: Record<number, string> = {};
  let nextUserId = 1;

  // Admin
  const adminUser: User = {
    id: nextUserId++,
    name: 'Dr. Subhajit Chatterjee',
    email: 'admin@gcelt.edu',
    role: 'ADMIN',
    isActive: true,
  };
  users.push(adminUser);
  passwords[adminUser.id] = 'Admin@123';

  // 4 Faculty
  const facultySpecs = [
    {
      name: 'Prof. Anirban Sengupta',
      email: 'faculty1@gcelt.edu',
      employeeId: 'FAC001',
      departmentId: 1,
      designation: 'Professor',
      phone: '+91-9830011001',
    },
    {
      name: 'Dr. Madhuchanda Banerjee',
      email: 'faculty2@gcelt.edu',
      employeeId: 'FAC002',
      departmentId: 1,
      designation: 'Associate Professor',
      phone: '+91-9830011002',
    },
    {
      name: 'Dr. Debashis Roy',
      email: 'faculty3@gcelt.edu',
      employeeId: 'FAC003',
      departmentId: 2,
      designation: 'Professor',
      phone: '+91-9830011003',
    },
    {
      name: 'Smt. Poulomi Dasgupta',
      email: 'faculty4@gcelt.edu',
      employeeId: 'FAC004',
      departmentId: 3,
      designation: 'Assistant Professor',
      phone: '+91-9830011004',
    },
  ];

  const faculty: FacultyProfile[] = facultySpecs.map((spec, idx) => {
    const user: User = {
      id: nextUserId++,
      name: spec.name,
      email: spec.email,
      role: 'FACULTY',
      isActive: true,
    };
    users.push(user);
    passwords[user.id] = 'Faculty@123';
    return {
      id: idx + 1,
      userId: user.id,
      name: spec.name,
      email: spec.email,
      employeeId: spec.employeeId,
      departmentId: spec.departmentId,
      designation: spec.designation,
      phone: spec.phone,
    };
  });

  // 24 Students
  const studentNames = [
    'Aarav Mukherjee',
    'Diya Chakraborty',
    'Rohan Sen',
    'Ananya Ghosh',
    'Siddharth Bose',
    'Ishita Dutta',
    'Kunal Sarkar',
    'Priya Mondal',
    'Arjun Saha',
    'Sneha Paul',
    'Vikramaditya Mitra',
    'Tanisha Dey',
    'Ritwik Bhattacharya',
    'Nandini Kundu',
    'Sourav Biswas',
    'Meghna Kar',
    'Aditya Halder',
    'Rupsa Nandi',
    'Pranav Mazumdar',
    'Shreya Guha',
    'Debjit Pal',
    'Oindrila Bagchi',
    'Soumya Goswami',
    'Aditi Ganguly',
  ];

  const deptGroupConfigs = [
    { departmentId: 1, code: 'CSE', semester: 3, defaultBatch: 2023 },
    { departmentId: 2, code: 'LT', semester: 4, defaultBatch: 2023 },
    { departmentId: 3, code: 'FT', semester: 5, defaultBatch: 2022 },
  ];

  const students: StudentProfile[] = studentNames.map((name, i) => {
    const groupIdx = Math.floor(i / 8); // 8 students per department
    const posInDept = (i % 8) + 1;
    const cfg = deptGroupConfigs[groupIdx];
    const batchYear = cfg.code === 'CSE' && posInDept > 4 ? 2024 : cfg.defaultBatch;
    const rollNo = `${cfg.code}${batchYear}${String(posInDept).padStart(3, '0')}`;
    const email = `student${i + 1}@gcelt.edu`;

    const user: User = {
      id: nextUserId++,
      name,
      email,
      role: 'STUDENT',
      isActive: true,
    };
    users.push(user);
    passwords[user.id] = 'Student@123';

    const birthYear = batchYear - 18;
    const birthMonth = String((i % 12) + 1).padStart(2, '0');
    const birthDay = String(((i * 3) % 27) + 1).padStart(2, '0');

    return {
      id: i + 1,
      userId: user.id,
      name,
      email,
      rollNo,
      departmentId: cfg.departmentId,
      semester: cfg.semester,
      batchYear,
      phone: `+91-98740${String(10000 + i * 137).slice(0, 5)}`,
      guardianName: `Shri ${name.split(' ')[1]} Guardian`,
      address: `${12 + i} Salt Lake Sector V, Kolkata`,
      dateOfBirth: `${birthYear}-${birthMonth}-${birthDay}`,
    };
  });

  // 3 Courses per department-semester group (9 total) so every student has 3 matching courses
  const courses: Course[] = [
    {
      id: 1,
      code: 'CS301',
      name: 'Data Structures & Algorithms',
      credits: 4,
      semester: 3,
      departmentId: 1,
      facultyId: 1,
    },
    {
      id: 2,
      code: 'CS302',
      name: 'Database Management Systems',
      credits: 4,
      semester: 3,
      departmentId: 1,
      facultyId: 2,
    },
    {
      id: 3,
      code: 'CS303',
      name: 'Operating Systems',
      credits: 3,
      semester: 3,
      departmentId: 1,
      facultyId: 1,
    },
    {
      id: 4,
      code: 'LT401',
      name: 'Principles of Leather Chemistry',
      credits: 4,
      semester: 4,
      departmentId: 2,
      facultyId: 3,
    },
    {
      id: 5,
      code: 'LT402',
      name: 'Tanning & Finishing Technology',
      credits: 4,
      semester: 4,
      departmentId: 2,
      facultyId: 3,
    },
    {
      id: 6,
      code: 'LT403',
      name: 'Polymer & Material Science',
      credits: 3,
      semester: 4,
      departmentId: 2,
      facultyId: 2,
    },
    {
      id: 7,
      code: 'FT501',
      name: 'Footwear Design & CAD',
      credits: 4,
      semester: 5,
      departmentId: 3,
      facultyId: 4,
    },
    {
      id: 8,
      code: 'FT502',
      name: 'Lasting & Pattern Engineering',
      credits: 4,
      semester: 5,
      departmentId: 3,
      facultyId: 4,
    },
    {
      id: 9,
      code: 'FT503',
      name: 'Biomechanics & Sole Construction',
      credits: 3,
      semester: 5,
      departmentId: 3,
      facultyId: 3,
    },
  ];

  // Enrollments: match department + semester
  const enrollments: Enrollment[] = [];
  let enrollmentId = 1;
  for (const student of students) {
    const matchingCourses = courses.filter(
      (c) => c.departmentId === student.departmentId && c.semester === student.semester
    );
    for (const course of matchingCourses) {
      enrollments.push({
        id: enrollmentId++,
        studentId: student.id,
        courseId: course.id,
      });
    }
  }

  // 3 low-attendance students (<70%), 3 toppers, 3 low-scorers
  const lowAttendanceStudentIds = new Set([3, 11, 19]);
  const topperStudentIds = new Set([1, 10, 18]);
  const lowScorerStudentIds = new Set([5, 14, 22]);

  // Attendance: last 30 weekdays per enrollment
  const weekdays = getLastWeekdays(30, '2026-11-26');
  const attendance: AttendanceRecord[] = [];
  let attendanceId = 1;

  for (const enr of enrollments) {
    const isLow = lowAttendanceStudentIds.has(enr.studentId);
    for (const date of weekdays) {
      const roll = rand();
      let status: AttendanceStatus;
      if (isLow) {
        if (roll < 0.55) status = 'PRESENT';
        else if (roll < 0.9) status = 'ABSENT';
        else status = 'LATE';
      } else {
        if (roll < 0.8) status = 'PRESENT';
        else if (roll < 0.92) status = 'ABSENT';
        else status = 'LATE';
      }

      attendance.push({
        id: attendanceId++,
        studentId: enr.studentId,
        courseId: enr.courseId,
        date,
        status,
      });
    }
  }

  // Marks: ASSIGNMENT/20, INTERNAL/30, MIDTERM/50 (no FINAL yet)
  const examConfigs: Array<{ examType: ExamType; maxMarks: number }> = [
    { examType: 'ASSIGNMENT', maxMarks: 20 },
    { examType: 'INTERNAL', maxMarks: 30 },
    { examType: 'MIDTERM', maxMarks: 50 },
  ];

  const marks: MarkRecord[] = [];
  let markId = 1;

  for (const enr of enrollments) {
    const isTopper = topperStudentIds.has(enr.studentId);
    const isLowScorer = lowScorerStudentIds.has(enr.studentId);

    for (const exam of examConfigs) {
      let ratio: number;
      let remarks: string;

      if (isTopper) {
        ratio = 0.86 + rand() * 0.12;
        remarks = 'Excellent performance';
      } else if (isLowScorer) {
        ratio = 0.32 + rand() * 0.16;
        remarks = 'Needs mentoring';
      } else {
        ratio = 0.56 + rand() * 0.28;
        remarks = 'Satisfactory';
      }

      const marksObtained = Math.round(exam.maxMarks * ratio * 2) / 2;

      marks.push({
        id: markId++,
        studentId: enr.studentId,
        courseId: enr.courseId,
        examType: exam.examType,
        maxMarks: exam.maxMarks,
        marksObtained,
        remarks,
      });
    }
  }

  // 6 Notices
  const notices: Notice[] = [
    {
      id: 1,
      title: 'Odd Semester End-Term Examination Schedule',
      body: 'Theory and practical examinations begin next month. Students must bring valid admit cards and institute IDs to every session.',
      audience: 'STUDENTS',
      priority: 'URGENT',
      postedByName: adminUser.name,
      createdAt: '2026-11-25T10:00:00.000Z',
      expiresAt: '2026-12-20T23:59:59.000Z',
    },
    {
      id: 2,
      title: 'Faculty Academic Review & Internal Marks Meeting',
      body: 'All department heads and course instructors are requested to meet in Conference Hall B on Friday at 3:00 PM to finalize internal evaluations.',
      audience: 'FACULTY',
      priority: 'IMPORTANT',
      postedByName: adminUser.name,
      createdAt: '2026-11-24T09:30:00.000Z',
      expiresAt: '2026-12-05T18:00:00.000Z',
    },
    {
      id: 3,
      title: 'Semester Fee & Lab Dues Reminder',
      body: 'Students with pending semester tuition or laboratory fees are advised to complete payment on the campus portal before the 30th.',
      audience: 'STUDENTS',
      priority: 'IMPORTANT',
      postedByName: adminUser.name,
      createdAt: '2026-11-22T11:15:00.000Z',
      expiresAt: '2026-12-10T23:59:59.000Z',
    },
    {
      id: 4,
      title: 'Industry Workshop: Sustainable Leather & Smart Footwear',
      body: 'A two-day hands-on workshop hosted jointly by the LT and FT departments is open for registration to all students and faculty.',
      audience: 'ALL',
      priority: 'NORMAL',
      postedByName: adminUser.name,
      createdAt: '2026-11-20T14:00:00.000Z',
      expiresAt: '2026-12-28T23:59:59.000Z',
    },
    {
      id: 5,
      title: 'Campus Holiday Notice — Annual Foundation Day',
      body: 'The campus will remain closed on account of Annual Foundation Day celebrations. Regular classes resume the following working day.',
      audience: 'ALL',
      priority: 'NORMAL',
      postedByName: adminUser.name,
      createdAt: '2026-11-18T08:45:00.000Z',
      expiresAt: '2026-12-02T23:59:59.000Z',
    },
    {
      id: 6,
      title: 'Midterm Assessment Results Published',
      body: 'Midterm and internal marks have been uploaded by faculty. Students can check course-wise breakdowns in their Results tab.',
      audience: 'STUDENTS',
      priority: 'URGENT',
      postedByName: adminUser.name,
      createdAt: '2026-11-16T16:20:00.000Z',
    },
  ];

  return {
    users,
    passwords,
    departments,
    students,
    faculty,
    courses,
    enrollments,
    attendance,
    marks,
    notices,
    auditLogs: [],
    attendanceMeta: {},
    marksMeta: {},
  };
}
