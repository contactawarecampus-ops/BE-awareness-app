import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import {
  buildCourse,
  buildDashboardGraph,
  FIXTURE_IDS,
} from '../testing/fixtures';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { StudentContentCacheService } from './student-content-cache.service';
import { StudentService } from './student.service';

describe('StudentService (milestone 1 dashboard)', () => {
  let service: StudentService;
  const students = createMockRepository<Student>();
  const enrollments = createMockRepository<Enrollment>();
  const courses = createMockRepository<Course>();
  const modules = createMockRepository<CourseModule>();
  const lessons = createMockRepository<Lesson>();
  const lessonProgress = createMockRepository<LessonProgress>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const assessmentAttempts = createMockRepository<AssessmentAttempt>();
  const certificates = createMockRepository<Certificate>();
  const resetTokens = createMockRepository<PasswordResetToken>();
  const invitations = createMockRepository<StudentInvitation>();
  const courseSettings = createMockRepository<CollegeCourseSetting>();
  const courseAccess = {
    assertLearningAllowed: jest.fn().mockResolvedValue(undefined),
  };
  const contentCache = {
    getOrSetCourseCurriculum: jest.fn(
      async (_courseId: string, factory: () => Promise<unknown>) => factory(),
    ),
    getOrSetResources: jest.fn(),
    getOrSetFaq: jest.fn(),
    getOrSetLessonShell: jest.fn(),
    invalidateContent: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    moduleProgress.exist.mockResolvedValue(true);
    assessmentAttempts.exist.mockResolvedValue(false);
    certificates.findOne.mockResolvedValue(null);
    courseSettings.find.mockResolvedValue([]);
    students.findOne.mockResolvedValue({
      id: FIXTURE_IDS.student,
      collegeId: FIXTURE_IDS.college,
    } as Student);
    contentCache.getOrSetCourseCurriculum.mockImplementation(
      async (_courseId: string, factory: () => Promise<unknown>) => factory(),
    );
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        StudentService,
        { provide: getRepositoryToken(Student), useValue: students },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        { provide: getRepositoryToken(Course), useValue: courses },
        { provide: getRepositoryToken(CourseModule), useValue: modules },
        { provide: getRepositoryToken(Lesson), useValue: lessons },
        {
          provide: getRepositoryToken(LessonProgress),
          useValue: lessonProgress,
        },
        {
          provide: getRepositoryToken(ModuleProgress),
          useValue: moduleProgress,
        },
        {
          provide: getRepositoryToken(AssessmentAttempt),
          useValue: assessmentAttempts,
        },
        {
          provide: getRepositoryToken(Certificate),
          useValue: certificates,
        },
        {
          provide: getRepositoryToken(PasswordResetToken),
          useValue: resetTokens,
        },
        {
          provide: getRepositoryToken(StudentInvitation),
          useValue: invitations,
        },
        {
          provide: getRepositoryToken(CollegeCourseSetting),
          useValue: courseSettings,
        },
        { provide: StudentContentCacheService, useValue: contentCache },
        { provide: CollegeCourseAccessService, useValue: courseAccess },
      ],
    }).compile();

    service = moduleRef.get(StudentService);
  });

  function mockCurriculumFromGraph(
    graph: ReturnType<typeof buildDashboardGraph>,
  ) {
    modules.find.mockResolvedValue(
      graph.modules.map(({ lessons: _lessons, ...mod }) => mod),
    );
    lessons.find.mockResolvedValue(
      graph.modules.flatMap((mod) =>
        mod.lessons.map((lesson) => ({ ...lesson, moduleId: mod.id })),
      ),
    );
  }

  describe('listCourses (Awareness Hub)', () => {
    it('returns catalogue with actions for available vs coming soon', async () => {
      courses.find.mockResolvedValue([
        buildCourse(),
        buildCourse({
          id: 'course-2',
          slug: 'mental-health-wellbeing',
          title: 'Mental Health & Student Wellbeing',
          status: 'coming_soon',
          plannedLessonCount: 16,
          estimatedMinutes: 45,
          sortOrder: 2,
        }),
        buildCourse({
          id: 'course-4',
          slug: 'anti-ragging-safe-campus',
          title: 'Anti-Ragging & Safe Campus',
          status: 'locked',
          plannedLessonCount: null,
          estimatedMinutes: null,
          sortOrder: 4,
        }),
      ]);
      enrollments.find.mockResolvedValue([
        { courseId: FIXTURE_IDS.course } as Enrollment,
      ]);

      const result = await service.listCourses(FIXTURE_IDS.student);

      expect(result.courses).toHaveLength(3);
      expect(result.courses[0]).toEqual(
        expect.objectContaining({
          title: 'HIV & Sexual Health Awareness',
          status: 'available',
          action: 'start_program',
          lessonCount: 16,
          estimatedMinutes: 45,
          enrolled: true,
          isDefault: true,
        }),
      );
      expect(result.courses[1].action).toBe('coming_soon');
      expect(result.courses[2]).toEqual(
        expect.objectContaining({
          status: 'locked',
          lessonCount: null,
          action: 'coming_soon',
          enrolled: false,
        }),
      );
    });

    it('hides available programmes that are not Visible unless already enrolled', async () => {
      const hiv = buildCourse();
      const mental = buildCourse({
        id: 'course-2',
        slug: 'mental-health-wellbeing',
        title: 'Mental Health',
        status: 'available',
        sortOrder: 2,
      });
      courses.find.mockResolvedValue([hiv, mental]);
      enrollments.find.mockResolvedValue([]);
      courseSettings.find.mockResolvedValue([
        {
          collegeId: FIXTURE_IDS.college,
          courseId: hiv.id,
          visible: false,
          locked: false,
        } as CollegeCourseSetting,
        {
          collegeId: FIXTURE_IDS.college,
          courseId: mental.id,
          visible: true,
          locked: false,
        } as CollegeCourseSetting,
      ]);

      const result = await service.listCourses(FIXTURE_IDS.student);

      expect(result.courses).toHaveLength(1);
      expect(result.courses[0].slug).toBe('mental-health-wellbeing');
    });

    it('marks Visible+Locked programmes as locked action', async () => {
      const hiv = buildCourse();
      courses.find.mockResolvedValue([hiv]);
      enrollments.find.mockResolvedValue([]);
      courseSettings.find.mockResolvedValue([
        {
          collegeId: FIXTURE_IDS.college,
          courseId: hiv.id,
          visible: true,
          locked: true,
        } as CollegeCourseSetting,
      ]);

      const result = await service.listCourses(FIXTURE_IDS.student);

      expect(result.courses).toHaveLength(1);
      expect(result.courses[0].action).toBe('locked');
    });
  });

  it('assembles dashboard with resume, progress, locked assessment', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue(graph.lessonProgress);
    moduleProgress.find.mockResolvedValue(graph.moduleProgress);

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);

    expect(dashboard.college.name).toBe('Demo College of Karnataka');
    expect(dashboard.course.title).toBe('HIV & Sexual Health Awareness');
    expect(dashboard.resume).toEqual(
      expect.objectContaining({
        moduleId: 'm2',
        moduleNumber: 2,
        lessonId: 'm2-l2',
        lessonNumber: 2,
        progressPercent: 58,
        minutesRemaining: 4,
      }),
    );
    expect(dashboard.progress).toEqual({
      overallPercent: 45,
      lessonsDone: 2,
      lessonsTotal: 3,
    });
    expect(dashboard.assessment.locked).toBe(true);
    expect(dashboard.certificate).toEqual({ earned: false, code: null });
    expect(dashboard.modules).toHaveLength(2);
    expect(dashboard.modules[0]).toEqual(
      expect.objectContaining({
        id: 'm1',
        status: 'complete',
        quizScore: '5 / 5',
      }),
    );
    expect(dashboard.catalogue).toEqual({
      modules: 2,
      lessons: 3,
      estimatedMinutes: 45,
      certificateOnPass: true,
    });
  });

  it('unlocks assessment when every module is complete', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue(graph.lessonProgress);
    moduleProgress.find.mockResolvedValue(
      graph.moduleProgress.map((row) => ({
        ...row,
        status: 'complete' as const,
        lessonsDone: 2,
      })),
    );

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);

    expect(dashboard.assessment.locked).toBe(false);
    expect(dashboard.assessment.message).toBe('Final assessment is unlocked');
  });

  it('caps progress at 90% until assessment is passed', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue(
      graph.lessonProgress.map((row) => ({
        ...row,
        status: 'done' as const,
        progressPercent: 100,
      })),
    );
    moduleProgress.find.mockResolvedValue([
      {
        ...graph.moduleProgress[0],
        status: 'complete' as const,
        lessonsDone: 1,
      },
      {
        ...graph.moduleProgress[1],
        status: 'complete' as const,
        lessonsDone: 2,
      },
    ]);

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);

    expect(dashboard.progress.overallPercent).toBe(90);
    expect(dashboard.progress.lessonsDone).toBe(3);
  });

  it('shows 100% progress after a passing assessment', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue(
      graph.lessonProgress.map((row) => ({
        ...row,
        status: 'done' as const,
        progressPercent: 100,
      })),
    );
    moduleProgress.find.mockResolvedValue([
      {
        ...graph.moduleProgress[0],
        status: 'complete' as const,
        lessonsDone: 1,
      },
      {
        ...graph.moduleProgress[1],
        status: 'complete' as const,
        lessonsDone: 2,
      },
    ]);
    assessmentAttempts.exist.mockResolvedValue(true);

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);

    expect(dashboard.progress.overallPercent).toBe(100);
    expect(dashboard.certificate).toEqual({ earned: false, code: null });
  });

  it('returns certificate earned when a certificate row exists', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue(
      graph.lessonProgress.map((row) => ({
        ...row,
        status: 'done' as const,
        progressPercent: 100,
      })),
    );
    moduleProgress.find.mockResolvedValue([
      {
        ...graph.moduleProgress[0],
        status: 'complete' as const,
        lessonsDone: 1,
      },
      {
        ...graph.moduleProgress[1],
        status: 'complete' as const,
        lessonsDone: 2,
      },
    ]);
    assessmentAttempts.exist.mockResolvedValue(true);
    certificates.findOne.mockResolvedValue({ code: 'AC-2026-00090001' });

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);

    expect(dashboard.progress.overallPercent).toBe(100);
    expect(dashboard.certificate).toEqual({
      earned: true,
      code: 'AC-2026-00090001',
    });
  });

  it('does not mark certificate earned for malformed codes', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue([]);
    moduleProgress.find.mockResolvedValue([]);
    certificates.findOne.mockResolvedValue({ code: 'NOT-A-VALID-CODE' });

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);

    expect(dashboard.certificate).toEqual({ earned: false, code: null });
  });

  it('throws when student is missing', async () => {
    students.findOne.mockResolvedValue(null);

    await expect(service.getDashboard('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws when student has no enrollment', async () => {
    students.findOne.mockResolvedValue(buildDashboardGraph().student);
    enrollments.findOne.mockResolvedValue(null);

    await expect(
      service.getDashboard(FIXTURE_IDS.student),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns null resume when no current lesson exists', async () => {
    const graph = buildDashboardGraph();
    students.findOne.mockResolvedValue(graph.student);
    enrollments.findOne.mockResolvedValue(graph.enrollment);
    mockCurriculumFromGraph(graph);
    lessonProgress.find.mockResolvedValue(
      graph.lessonProgress.map((row) =>
        row.status === 'current'
          ? { ...row, status: 'locked' as const, progressPercent: 0 }
          : row,
      ),
    );
    moduleProgress.find.mockResolvedValue(graph.moduleProgress);

    const dashboard = await service.getDashboard(FIXTURE_IDS.student);
    expect(dashboard.resume).toBeNull();
  });

  describe('updatePreferences', () => {
    it('records privacy contract acceptance', async () => {
      const student = buildDashboardGraph().student;
      student.privacyContractAcceptedAt = null;
      student.onboardingCompletedAt = null;
      students.findOne.mockResolvedValue(student);
      students.save.mockImplementation(async (value) => value);

      const result = await service.updatePreferences(FIXTURE_IDS.student, {
        privacyContractAccepted: true,
      });

      expect(result.privacyContractAccepted).toBe(true);
      expect(result.onboardingCompleted).toBe(false);
    });

    it('completes onboarding when language is set after privacy contract', async () => {
      const student = buildDashboardGraph().student;
      student.onboardingCompletedAt = null;
      student.privacyContractAcceptedAt = new Date('2026-01-01');
      students.findOne.mockResolvedValue(student);
      students.save.mockImplementation(async (value) => value);

      const result = await service.updatePreferences(FIXTURE_IDS.student, {
        language: 'kn',
        department: 'B.Com',
        year: 'Year 1',
      });

      expect(result.language).toBe('kn');
      expect(result.department).toBe('B.Com');
      expect(result.year).toBe('Year 1');
      expect(result.onboardingCompleted).toBe(true);
    });

    it('does not complete onboarding before privacy contract', async () => {
      const student = buildDashboardGraph().student;
      student.privacyContractAcceptedAt = null;
      student.onboardingCompletedAt = null;
      students.findOne.mockResolvedValue(student);
      students.save.mockImplementation(async (value) => value);

      const result = await service.updatePreferences(FIXTURE_IDS.student, {
        language: 'en',
      });

      expect(result.onboardingCompleted).toBe(false);
    });
  });

  describe('profile', () => {
    it('returns public profile with email locked', async () => {
      students.findOne.mockResolvedValue(buildDashboardGraph().student);

      const profile = await service.getProfile(FIXTURE_IDS.student);
      expect(profile.emailEditable).toBe(false);
      expect(profile.email).toBe('student@democollege.edu');
      expect(JSON.stringify(profile)).not.toContain('passwordHash');
    });

    it('updates allowed profile fields', async () => {
      const student = buildDashboardGraph().student;
      students.findOne.mockResolvedValue(student);
      students.save.mockImplementation(async (v) => v);

      const updated = await service.updateProfile(FIXTURE_IDS.student, {
        firstName: 'Ani',
        language: 'kn',
        department: 'B.Com',
      });

      expect(updated.firstName).toBe('Ani');
      expect(updated.language).toBe('kn');
      expect(updated.department).toBe('B.Com');
    });
  });
});
