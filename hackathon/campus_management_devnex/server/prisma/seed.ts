import {
  AttendanceStatus,
  ExamType,
  NoticeAudience,
  NoticePriority,
  Prisma,
  PrismaClient,
  Role,
} from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/**
 * Deterministic pseudo-random number generator (Mulberry32).
 * Ensures the seed script produces the exact same dataset on every run.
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
 * Returns the last `count` weekday dates (Mon-Fri) normalized to UTC midnight
 * so they map cleanly to MySQL DATE columns (@db.Date).
 */
function getLastWeekdays(count: number): Date[] {
  const dates: Date[] = [];
  const cursor = new Date();
  cursor.setUTCHours(0, 0, 0, 0);

  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(new Date(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return dates.reverse();
}

async function main(): Promise<void> {
  const rand = createSeededRandom(20261126);

  console.log('🧹 Clearing existing database records...');
  // Delete in reverse dependency order to respect foreign key constraints
  await prisma.auditLog.deleteMany();
  await prisma.notice.deleteMany();
  await prisma.mark.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.course.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.facultyProfile.deleteMany();
  await prisma.department.deleteMany();
  await prisma.user.deleteMany();

  console.log('🔐 Hashing demo passwords...');
  const [adminHash, facultyHash, studentHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Faculty@123', 10),
    bcrypt.hash('Student@123', 10),
  ]);

  // 1. Departments
  console.log('🏫 Creating departments...');
  await prisma.department.createMany({
    data: [
      { name: 'Computer Science & Engineering', code: 'CSE' },
      { name: 'Leather Technology', code: 'LT' },
      { name: 'Footwear Technology', code: 'FT' },
    ],
  });

  const departments = await prisma.department.findMany({ orderBy: { id: 'asc' } });
  const deptByCode = new Map(departments.map((d) => [d.code, d]));
  const cseDept = deptByCode.get('CSE')!;
  const ltDept = deptByCode.get('LT')!;
  const ftDept = deptByCode.get('FT')!;

  // 2. Admin User
  console.log('👤 Creating admin user...');
  const adminUser = await prisma.user.create({
    data: {
      name: 'Dr. Subhajit Chatterjee',
      email: 'admin@gcelt.edu',
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
  });

  // 3. Faculty Users & Profiles (4 faculty members)
  console.log('👩‍🏫 Creating faculty members...');
  const facultySeeds = [
    {
      name: 'Prof. Anirban Sengupta',
      email: 'faculty1@gcelt.edu',
      employeeId: 'FAC001',
      departmentId: cseDept.id,
      designation: 'Professor',
      phone: '+91-9830011001',
    },
    {
      name: 'Dr. Madhuchanda Banerjee',
      email: 'faculty2@gcelt.edu',
      employeeId: 'FAC002',
      departmentId: cseDept.id,
      designation: 'Associate Professor',
      phone: '+91-9830011002',
    },
    {
      name: 'Dr. Debashis Roy',
      email: 'faculty3@gcelt.edu',
      employeeId: 'FAC003',
      departmentId: ltDept.id,
      designation: 'Professor',
      phone: '+91-9830011003',
    },
    {
      name: 'Smt. Poulomi Dasgupta',
      email: 'faculty4@gcelt.edu',
      employeeId: 'FAC004',
      departmentId: ftDept.id,
      designation: 'Assistant Professor',
      phone: '+91-9830011004',
    },
  ];

  const createdFaculty: Array<{ id: number; userId: number; departmentId: number }> = [];
  for (const item of facultySeeds) {
    const user = await prisma.user.create({
      data: {
        name: item.name,
        email: item.email,
        passwordHash: facultyHash,
        role: Role.FACULTY,
        facultyProfile: {
          create: {
            employeeId: item.employeeId,
            departmentId: item.departmentId,
            designation: item.designation,
            phone: item.phone,
          },
        },
      },
      include: { facultyProfile: true },
    });
    if (user.facultyProfile) {
      createdFaculty.push({
        id: user.facultyProfile.id,
        userId: user.id,
        departmentId: item.departmentId,
      });
    }
  }

  // 4. Students (24 students spread across CSE, LT, FT and semesters 3-5)
  console.log('🎓 Creating 24 students...');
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

  const deptConfigs = [
    { dept: cseDept, semester: 3, defaultBatch: 2023 },
    { dept: ltDept, semester: 4, defaultBatch: 2023 },
    { dept: ftDept, semester: 5, defaultBatch: 2022 },
  ];

  // Store 3 students who will intentionally have <70% attendance for UI warning badges
  const lowAttendanceStudentIndices = new Set([2, 10, 18]);
  // Store 3 toppers and 3 low scorers for realistic mark variance
  const topperIndices = new Set([0, 9, 17]);
  const lowScorerIndices = new Set([4, 13, 21]);

  interface CreatedStudentInfo {
    profileId: number;
    departmentId: number;
    semester: number;
    studentIndex: number;
  }

  const createdStudents: CreatedStudentInfo[] = [];

  for (let i = 0; i < studentNames.length; i++) {
    const groupIdx = Math.floor(i / 8); // 8 students per department
    const posInDept = (i % 8) + 1;
    const cfg = deptConfigs[groupIdx];
    const batchYear =
      cfg.dept.code === 'CSE' && posInDept > 4 ? 2024 : cfg.defaultBatch;
    const rollNo = `${cfg.dept.code}${batchYear}${String(posInDept).padStart(3, '0')}`;
    const birthYear = batchYear - 18;
    const birthMonth = (i % 12);
    const birthDay = ((i * 3) % 27) + 1;

    const user = await prisma.user.create({
      data: {
        name: studentNames[i],
        email: `student${i + 1}@gcelt.edu`,
        passwordHash: studentHash,
        role: Role.STUDENT,
        studentProfile: {
          create: {
            rollNo,
            departmentId: cfg.dept.id,
            semester: cfg.semester,
            batchYear,
            phone: `+91-98740${String(10000 + i * 137).slice(0, 5)}`,
            guardianName: `Shri ${studentNames[i].split(' ')[1]} Guardian`,
            address: `${12 + i} Salt Lake Sector V, Kolkata`,
            dateOfBirth: new Date(Date.UTC(birthYear, birthMonth, birthDay)),
          },
        },
      },
      include: { studentProfile: true },
    });

    if (user.studentProfile) {
      createdStudents.push({
        profileId: user.studentProfile.id,
        departmentId: cfg.dept.id,
        semester: cfg.semester,
        studentIndex: i,
      });
    }
  }

  // 5. Courses (3 courses per department/semester -> 9 courses total so every student has >= 3 courses)
  console.log('📚 Creating courses...');
  const courseSeeds = [
    // CSE - Semester 3
    {
      code: 'CS301',
      name: 'Data Structures & Algorithms',
      credits: 4,
      semester: 3,
      departmentId: cseDept.id,
      facultyId: createdFaculty[0].id,
      facultyUserId: createdFaculty[0].userId,
    },
    {
      code: 'CS302',
      name: 'Database Management Systems',
      credits: 4,
      semester: 3,
      departmentId: cseDept.id,
      facultyId: createdFaculty[1].id,
      facultyUserId: createdFaculty[1].userId,
    },
    {
      code: 'CS303',
      name: 'Operating Systems',
      credits: 3,
      semester: 3,
      departmentId: cseDept.id,
      facultyId: createdFaculty[0].id,
      facultyUserId: createdFaculty[0].userId,
    },
    // LT - Semester 4
    {
      code: 'LT401',
      name: 'Principles of Leather Chemistry',
      credits: 4,
      semester: 4,
      departmentId: ltDept.id,
      facultyId: createdFaculty[2].id,
      facultyUserId: createdFaculty[2].userId,
    },
    {
      code: 'LT402',
      name: 'Tanning & Finishing Technology',
      credits: 4,
      semester: 4,
      departmentId: ltDept.id,
      facultyId: createdFaculty[2].id,
      facultyUserId: createdFaculty[2].userId,
    },
    {
      code: 'LT403',
      name: 'Polymer & Material Science',
      credits: 3,
      semester: 4,
      departmentId: ltDept.id,
      facultyId: createdFaculty[1].id,
      facultyUserId: createdFaculty[1].userId,
    },
    // FT - Semester 5
    {
      code: 'FT501',
      name: 'Footwear Design & CAD',
      credits: 4,
      semester: 5,
      departmentId: ftDept.id,
      facultyId: createdFaculty[3].id,
      facultyUserId: createdFaculty[3].userId,
    },
    {
      code: 'FT502',
      name: 'Lasting & Pattern Engineering',
      credits: 4,
      semester: 5,
      departmentId: ftDept.id,
      facultyId: createdFaculty[3].id,
      facultyUserId: createdFaculty[3].userId,
    },
    {
      code: 'FT503',
      name: 'Biomechanics & Sole Construction',
      credits: 3,
      semester: 5,
      departmentId: ftDept.id,
      facultyId: createdFaculty[2].id,
      facultyUserId: createdFaculty[2].userId,
    },
  ];

  await prisma.course.createMany({
    data: courseSeeds.map((c) => ({
      code: c.code,
      name: c.name,
      credits: c.credits,
      semester: c.semester,
      departmentId: c.departmentId,
      facultyId: c.facultyId,
    })),
  });

  const dbCourses = await prisma.course.findMany({ orderBy: { id: 'asc' } });
  const facultyUserByCourseId = new Map<number, number>();
  for (const dbCourse of dbCourses) {
    const seedCourse = courseSeeds.find((c) => c.code === dbCourse.code);
    facultyUserByCourseId.set(
      dbCourse.id,
      seedCourse?.facultyUserId ?? adminUser.id
    );
  }

  // 6. Enrollments (match student department + semester)
  console.log('📝 Creating enrollments...');
  const enrollmentRows: Prisma.EnrollmentCreateManyInput[] = [];
  const enrollmentMeta: Array<{
    studentId: number;
    courseId: number;
    studentIndex: number;
    facultyUserId: number;
  }> = [];

  for (const student of createdStudents) {
    const matchingCourses = dbCourses.filter(
      (c) => c.departmentId === student.departmentId && c.semester === student.semester
    );
    for (const course of matchingCourses) {
      enrollmentRows.push({
        studentId: student.profileId,
        courseId: course.id,
      });
      enrollmentMeta.push({
        studentId: student.profileId,
        courseId: course.id,
        studentIndex: student.studentIndex,
        facultyUserId: facultyUserByCourseId.get(course.id) ?? adminUser.id,
      });
    }
  }

  await prisma.enrollment.createMany({ data: enrollmentRows });

  // 7. Attendance (last 30 weekdays per enrollment)
  console.log('📅 Generating 30-day attendance records...');
  const weekdays = getLastWeekdays(30);
  const attendanceRows: Prisma.AttendanceCreateManyInput[] = [];

  for (const enr of enrollmentMeta) {
    const isLowAttendance = lowAttendanceStudentIndices.has(enr.studentIndex);

    for (const day of weekdays) {
      const roll = rand();
      let status: AttendanceStatus;

      if (isLowAttendance) {
        // Below 70% attendance (~55% PRESENT, ~35% ABSENT, ~10% LATE)
        if (roll < 0.55) status = AttendanceStatus.PRESENT;
        else if (roll < 0.9) status = AttendanceStatus.ABSENT;
        else status = AttendanceStatus.LATE;
      } else {
        // Normal realistic mix (~80% PRESENT, ~12% ABSENT, ~8% LATE)
        if (roll < 0.8) status = AttendanceStatus.PRESENT;
        else if (roll < 0.92) status = AttendanceStatus.ABSENT;
        else status = AttendanceStatus.LATE;
      }

      attendanceRows.push({
        studentId: enr.studentId,
        courseId: enr.courseId,
        date: day,
        status,
        markedById: enr.facultyUserId,
      });
    }
  }

  await prisma.attendance.createMany({ data: attendanceRows });

  // 8. Marks (ASSIGNMENT /20, INTERNAL /30, MIDTERM /50 — FINAL left empty)
  console.log('📊 Generating assessment marks...');
  const examConfigs: Array<{ examType: ExamType; maxMarks: number }> = [
    { examType: ExamType.ASSIGNMENT, maxMarks: 20 },
    { examType: ExamType.INTERNAL, maxMarks: 30 },
    { examType: ExamType.MIDTERM, maxMarks: 50 },
  ];

  const markRows: Prisma.MarkCreateManyInput[] = [];

  for (const enr of enrollmentMeta) {
    const isTopper = topperIndices.has(enr.studentIndex);
    const isLowScorer = lowScorerIndices.has(enr.studentIndex);

    for (const exam of examConfigs) {
      let ratio: number;
      let remarks: string;

      if (isTopper) {
        ratio = 0.86 + rand() * 0.12; // 86% - 98%
        remarks = 'Excellent performance';
      } else if (isLowScorer) {
        ratio = 0.32 + rand() * 0.16; // 32% - 48%
        remarks = 'Needs academic mentoring';
      } else {
        ratio = 0.56 + rand() * 0.28; // 56% - 84%
        remarks = 'Satisfactory progress';
      }

      const marksObtained = Math.round(exam.maxMarks * ratio * 2) / 2;

      markRows.push({
        studentId: enr.studentId,
        courseId: enr.courseId,
        examType: exam.examType,
        maxMarks: exam.maxMarks,
        marksObtained,
        remarks,
        enteredById: enr.facultyUserId,
      });
    }
  }

  await prisma.mark.createMany({ data: markRows });

  // 9. Notices (6 realistic notices)
  console.log('📢 Creating campus notices...');
  const now = new Date();
  const daysFromNow = (days: number): Date =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  await prisma.notice.createMany({
    data: [
      {
        title: 'Odd Semester End-Term Examination Schedule Released',
        body: 'The timetable for Odd Semester theory and practical examinations has been published. Students must carry their valid college ID cards and admit cards to the examination hall.',
        audience: NoticeAudience.STUDENTS,
        priority: NoticePriority.URGENT,
        postedById: adminUser.id,
        expiresAt: daysFromNow(21),
      },
      {
        title: 'Faculty Academic Review & Marks Submission Meeting',
        body: 'All department heads and faculty members are requested to attend the academic review meeting in Conference Hall B on Friday at 3:00 PM to finalize internal assessment marks.',
        audience: NoticeAudience.FACULTY,
        priority: NoticePriority.IMPORTANT,
        postedById: adminUser.id,
        expiresAt: daysFromNow(10),
      },
      {
        title: 'Semester Tuition & Lab Fee Payment Reminder',
        body: 'Students with pending semester or laboratory fees are advised to clear their dues via the campus accounts portal before the end of this month to avoid late surcharges.',
        audience: NoticeAudience.STUDENTS,
        priority: NoticePriority.IMPORTANT,
        postedById: adminUser.id,
        expiresAt: daysFromNow(14),
      },
      {
        title: 'National Workshop on Sustainable Leather & Smart Footwear',
        body: 'The Departments of Leather Technology and Footwear Technology are hosting a 2-day industry workshop in collaboration with leading footwear R&D labs. Registration is open to all students.',
        audience: NoticeAudience.ALL,
        priority: NoticePriority.NORMAL,
        postedById: adminUser.id,
        expiresAt: daysFromNow(30),
      },
      {
        title: 'Campus Holiday Notice — Foundation Day',
        body: 'The institute will remain closed on account of Annual Foundation Day celebrations. Regular classes and laboratory sessions will resume on the following working day.',
        audience: NoticeAudience.ALL,
        priority: NoticePriority.NORMAL,
        postedById: adminUser.id,
        expiresAt: daysFromNow(7),
      },
      {
        title: 'DEV</>NEXUS Campus Innovation Hackathon Submissions Open',
        body: 'Student teams participating in the EdTech / Digital Campus track must submit their working prototype repositories before midnight this Sunday.',
        audience: NoticeAudience.ALL,
        priority: NoticePriority.URGENT,
        postedById: adminUser.id,
        expiresAt: daysFromNow(5),
      },
    ],
  });

  // 10. AuditLog entries
  console.log('🧾 Creating audit logs...');
  await prisma.auditLog.createMany({
    data: [
      {
        userId: adminUser.id,
        action: 'CREATE',
        entity: 'Department',
        entityId: cseDept.id,
        details: { code: cseDept.code, name: cseDept.name },
      },
      {
        userId: adminUser.id,
        action: 'CREATE',
        entity: 'Course',
        entityId: dbCourses[0]?.id ?? null,
        details: { code: dbCourses[0]?.code ?? 'CS301' },
      },
      {
        userId: adminUser.id,
        action: 'CREATE',
        entity: 'Notice',
        entityId: null,
        details: { count: 6, source: 'seed' },
      },
      {
        userId: createdFaculty[0]?.userId ?? adminUser.id,
        action: 'UPDATE',
        entity: 'Mark',
        entityId: null,
        details: { examTypes: ['ASSIGNMENT', 'INTERNAL', 'MIDTERM'] },
      },
    ],
  });

  // Summary counts
  const [
    userCount,
    deptCount,
    studentCount,
    facultyCount,
    courseCount,
    enrollmentCount,
    attendanceCount,
    markCount,
    noticeCount,
    auditCount,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.department.count(),
    prisma.studentProfile.count(),
    prisma.facultyProfile.count(),
    prisma.course.count(),
    prisma.enrollment.count(),
    prisma.attendance.count(),
    prisma.mark.count(),
    prisma.notice.count(),
    prisma.auditLog.count(),
  ]);

  console.log('\n✅ Seed completed! Database summary:');
  console.table([
    { Table: 'User', Count: userCount },
    { Table: 'Department', Count: deptCount },
    { Table: 'StudentProfile', Count: studentCount },
    { Table: 'FacultyProfile', Count: facultyCount },
    { Table: 'Course', Count: courseCount },
    { Table: 'Enrollment', Count: enrollmentCount },
    { Table: 'Attendance', Count: attendanceCount },
    { Table: 'Mark', Count: markCount },
    { Table: 'Notice', Count: noticeCount },
    { Table: 'AuditLog', Count: auditCount },
  ]);

  console.log('🔑 Demo Login Credentials:');
  console.table([
    { Role: 'ADMIN', Email: 'admin@gcelt.edu', Password: 'Admin@123' },
    {
      Role: 'FACULTY',
      Email: 'faculty1@gcelt.edu .. faculty4@gcelt.edu',
      Password: 'Faculty@123',
    },
    {
      Role: 'STUDENT',
      Email: 'student1@gcelt.edu .. student24@gcelt.edu',
      Password: 'Student@123',
    },
  ]);
}

main()
  .catch((error: unknown) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
