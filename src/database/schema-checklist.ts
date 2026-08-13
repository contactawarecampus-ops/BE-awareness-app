/**
 * Production schema checklist — used by `npm run db:verify`.
 * Keep in sync with TypeORM entities under src/entities/.
 */

export type ColumnCheck = {
  table: string;
  column: string;
};

export type IndexCheck = {
  table: string;
  index: string;
};

/** All application tables that must exist before go-live. */
export const REQUIRED_TABLES = [
  'anonymous_questions',
  'assessment_attempts',
  'assessment_questions',
  'certificate_counters',
  'certificates',
  'college_course_settings',
  'college_staff',
  'colleges',
  'course_modules',
  'courses',
  'enrollments',
  'faq_entries',
  'invite_upload_jobs',
  'lesson_progress',
  'lessons',
  'module_progress',
  'password_reset_tokens',
  'quiz_questions',
  'resource_links',
  'staff_password_reset_tokens',
  'student_invitations',
  'students',
] as const;

/**
 * Columns added after the original sync baseline — must exist when DB_SYNC=false.
 * Also covers other critical nullable / gate columns used in production flows.
 */
export const REQUIRED_COLUMNS: ColumnCheck[] = [
  { table: 'colleges', column: 'contactPhone' },
  { table: 'colleges', column: 'active' },
  { table: 'colleges', column: 'isIndependentPool' },
  { table: 'colleges', column: 'registrationMessage' },
  { table: 'colleges', column: 'activatedAt' },
  { table: 'student_invitations', column: 'fullName' },
  { table: 'student_invitations', column: 'department' },
  { table: 'student_invitations', column: 'year' },
  { table: 'student_invitations', column: 'linkedStudentId' },
  { table: 'student_invitations', column: 'usedAt' },
  { table: 'students', column: 'language' },
  { table: 'students', column: 'privacyPolicyAcceptedAt' },
  { table: 'students', column: 'privacyContractAcceptedAt' },
  { table: 'students', column: 'onboardingCompletedAt' },
  { table: 'students', column: 'department' },
  { table: 'students', column: 'year' },
  { table: 'invite_upload_jobs', column: 'collegeId' },
  { table: 'invite_upload_jobs', column: 'status' },
  { table: 'invite_upload_jobs', column: 'total' },
  { table: 'invite_upload_jobs', column: 'processed' },
  { table: 'invite_upload_jobs', column: 'summary' },
  { table: 'invite_upload_jobs', column: 'students' },
  { table: 'invite_upload_jobs', column: 'results' },
  { table: 'college_course_settings', column: 'collegeId' },
  { table: 'college_course_settings', column: 'courseId' },
  { table: 'college_course_settings', column: 'visible' },
  { table: 'college_course_settings', column: 'locked' },
];

export const REQUIRED_INDEXES: IndexCheck[] = [
  {
    table: 'invite_upload_jobs',
    index: 'invite_upload_jobs_one_active_per_college',
  },
  {
    table: 'college_course_settings',
    index: 'idx_college_course_settings_college',
  },
];
