import { z } from 'zod';

const CURRENT_YEAR = new Date().getFullYear();

export function normalizeIndianPhone(raw: string): string {
  return raw.replace(/[\s-]/g, '').replace(/^\+91/, '');
}

const optionalIndianPhone = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      const digits = normalizeIndianPhone(val);
      return /^[6-9]\d{9}$/.test(digits);
    },
    { message: 'Enter a valid 10-digit Indian mobile number' }
  );

const optionalDob = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      const dob = new Date(val);
      if (Number.isNaN(dob.getTime())) return false;
      const now = new Date();
      if (dob >= now) return false;
      const age =
        now.getFullYear() -
        dob.getFullYear() -
        (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
      return age >= 15;
    },
    { message: 'Date of birth must be in the past and student at least 15 years old' }
  );

export const studentFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  rollNo: z.string().trim().min(3, 'Roll number is required'),
  departmentId: z.coerce.number().int().positive('Select a department'),
  semester: z.coerce
    .number()
    .int()
    .min(1, 'Semester must be between 1 and 8')
    .max(8, 'Semester must be between 1 and 8'),
  batchYear: z.coerce
    .number()
    .int()
    .min(2015, 'Batch year must be 2015 or later')
    .max(CURRENT_YEAR, `Batch year cannot exceed ${CURRENT_YEAR}`),
  phone: optionalIndianPhone,
  guardianName: z.string().trim().optional(),
  dateOfBirth: optionalDob,
  address: z.string().trim().optional(),
});

export const facultyFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  employeeId: z.string().trim().min(3, 'Employee ID is required'),
  departmentId: z.coerce.number().int().positive('Select a department'),
  designation: z.string().trim().min(2, 'Designation is required'),
  phone: optionalIndianPhone,
});

export const courseFormSchema = z.object({
  code: z.string().trim().min(2, 'Course code is required'),
  name: z.string().trim().min(2, 'Course name is required'),
  credits: z.coerce
    .number()
    .int()
    .min(1, 'Credits must be between 1 and 6')
    .max(6, 'Credits must be between 1 and 6'),
  semester: z.coerce
    .number()
    .int()
    .min(1, 'Semester must be between 1 and 8')
    .max(8, 'Semester must be between 1 and 8'),
  departmentId: z.coerce.number().int().positive('Select a department'),
  facultyId: z.string().optional(),
});

export const noticeFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(100, 'Title cannot exceed 100 characters'),
    body: z
      .string()
      .trim()
      .min(5, 'Body must be at least 5 characters')
      .max(1000, 'Body cannot exceed 1000 characters'),
    audience: z.enum(['ALL', 'STUDENTS', 'FACULTY']),
    priority: z.enum(['NORMAL', 'IMPORTANT', 'URGENT']),
    publishAt: z.string().trim().optional(),
    expiresAt: z.string().trim().optional(),
  })
  .refine(
    (data) => {
      if (!data.expiresAt) return true;
      const exp = new Date(data.expiresAt).getTime();
      if (Number.isNaN(exp)) return false;
      const refTime = data.publishAt ? new Date(data.publishAt).getTime() : Date.now();
      return Number.isNaN(refTime) ? false : exp > refTime;
    },
    {
      message: 'Expiry date must be after the publish/current time',
      path: ['expiresAt'],
    }
  );

export type StudentFormValues = z.infer<typeof studentFormSchema>;
export type FacultyFormValues = z.infer<typeof facultyFormSchema>;
export type CourseFormValues = z.infer<typeof courseFormSchema>;
export type NoticeFormValues = z.infer<typeof noticeFormSchema>;
