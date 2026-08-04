import { College } from '../entities/college.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';

export const FIXTURE_IDS = {
  college: 'college-1',
  student: 'student-1',
  course: 'course-1',
  module1: 'module-1',
  module2: 'module-2',
  lessonM1L1: 'lesson-m1-l1',
  lessonM2L1: 'lesson-m2-l1',
  lessonM2L2: 'lesson-m2-l2',
  enrollment: 'enrollment-1',
} as const;

export function buildCollege(overrides: Partial<College> = {}): College {
  return {
    id: FIXTURE_IDS.college,
    name: 'Demo College of Karnataka',
    emailDomain: 'democollege.edu',
    active: true,
    isIndependentPool: false,
    registrationMessage: null,
    activatedAt: new Date('2026-01-01'),
    students: [],
    staff: [],
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as College;
}

export function buildStudent(overrides: Partial<Student> = {}): Student {
  const college = overrides.college ?? buildCollege();
  return {
    id: FIXTURE_IDS.student,
    firstName: 'Ananya',
    lastName: 'Rao',
    email: 'student@democollege.edu',
    passwordHash: '$2b$10$hashed',
    department: 'B.Sc Nursing',
    year: 'Year 2',
    language: 'en',
    privacyPolicyAcceptedAt: new Date('2026-01-01'),
    privacyContractAcceptedAt: new Date('2026-01-01'),
    onboardingCompletedAt: new Date('2026-01-01'),
    college,
    collegeId: college.id,
    enrollments: [],
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as Student;
}

export function buildCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: FIXTURE_IDS.course,
    slug: 'hiv-sexual-health',
    title: 'HIV & Sexual Health Awareness',
    status: 'available',
    plannedLessonCount: 16,
    estimatedMinutes: 45,
    passThresholdPercent: 80,
    certificateOnPass: true,
    sortOrder: 1,
    modules: [],
    enrollments: [],
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as Course;
}

export function buildLesson(
  overrides: Partial<Lesson> & Pick<Lesson, 'id' | 'slug' | 'title' | 'sortOrder' | 'moduleId'>,
): Lesson {
  return {
    kind: 'read',
    minutes: 3,
    body: [],
    callout: null,
    tryIt: null,
    module: undefined as unknown as CourseModule,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as Lesson;
}

export function buildModule(
  overrides: Partial<CourseModule> &
    Pick<CourseModule, 'id' | 'slug' | 'number' | 'title' | 'courseId'>,
): CourseModule {
  return {
    description: 'Module description',
    minutes: 12,
    reviewState: 'pending',
    course: undefined as unknown as Course,
    lessons: [],
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as CourseModule;
}

export function buildEnrollment(
  overrides: Partial<Enrollment> = {},
): Enrollment {
  const course = overrides.course ?? buildCourse();
  return {
    id: FIXTURE_IDS.enrollment,
    studentId: FIXTURE_IDS.student,
    courseId: course.id,
    course,
    student: undefined as unknown as Student,
    enrolledAt: new Date('2026-01-01'),
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as Enrollment;
}

export function buildLessonProgress(
  overrides: Partial<LessonProgress> &
    Pick<LessonProgress, 'lessonId' | 'status'>,
): LessonProgress {
  return {
    id: `lp-${overrides.lessonId}`,
    studentId: FIXTURE_IDS.student,
    progressPercent: overrides.status === 'done' ? 100 : 0,
    minutesRemaining: null,
    completedAt: overrides.status === 'done' ? new Date('2026-01-02') : null,
    student: undefined as unknown as Student,
    lesson: undefined as unknown as Lesson,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as LessonProgress;
}

export function buildModuleProgress(
  overrides: Partial<ModuleProgress> &
    Pick<ModuleProgress, 'moduleId' | 'status'>,
): ModuleProgress {
  return {
    id: `mp-${overrides.moduleId}`,
    studentId: FIXTURE_IDS.student,
    lessonsDone: 0,
    quizScore: null,
    student: undefined as unknown as Student,
    module: undefined as unknown as CourseModule,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as ModuleProgress;
}

/** Two-module course matching dashboard resume / progress scenarios. */
export function buildDashboardGraph() {
  const course = buildCourse();
  const m1Lessons = [
    buildLesson({
      id: FIXTURE_IDS.lessonM1L1,
      slug: 'm1-l1',
      title: 'How HIV is and isn\'t transmitted',
      sortOrder: 1,
      moduleId: FIXTURE_IDS.module1,
      minutes: 3,
    }),
  ];
  const m2Lessons = [
    buildLesson({
      id: FIXTURE_IDS.lessonM2L1,
      slug: 'm2-l1',
      title: 'What STIs are',
      sortOrder: 1,
      moduleId: FIXTURE_IDS.module2,
      minutes: 3,
    }),
    buildLesson({
      id: FIXTURE_IDS.lessonM2L2,
      slug: 'm2-l2',
      title: 'Why many STIs have no symptoms at all',
      sortOrder: 2,
      moduleId: FIXTURE_IDS.module2,
      minutes: 4,
    }),
  ];

  const modules = [
    buildModule({
      id: FIXTURE_IDS.module1,
      slug: 'm1',
      number: 1,
      title: 'Understanding HIV',
      courseId: course.id,
      reviewState: 'reviewed',
      lessons: m1Lessons,
    }),
    buildModule({
      id: FIXTURE_IDS.module2,
      slug: 'm2',
      number: 2,
      title: 'Sexual health & STIs',
      courseId: course.id,
      reviewState: 'pending',
      lessons: m2Lessons,
    }),
  ];

  return {
    student: buildStudent(),
    course,
    enrollment: buildEnrollment({ course }),
    modules,
    lessonProgress: [
      buildLessonProgress({
        lessonId: FIXTURE_IDS.lessonM1L1,
        status: 'done',
        progressPercent: 100,
      }),
      buildLessonProgress({
        lessonId: FIXTURE_IDS.lessonM2L1,
        status: 'done',
        progressPercent: 100,
      }),
      buildLessonProgress({
        lessonId: FIXTURE_IDS.lessonM2L2,
        status: 'current',
        progressPercent: 58,
        minutesRemaining: 4,
      }),
    ],
    moduleProgress: [
      buildModuleProgress({
        moduleId: FIXTURE_IDS.module1,
        status: 'complete',
        lessonsDone: 1,
        quizScore: '5 / 5',
      }),
      buildModuleProgress({
        moduleId: FIXTURE_IDS.module2,
        status: 'in_progress',
        lessonsDone: 1,
      }),
    ],
  };
}
