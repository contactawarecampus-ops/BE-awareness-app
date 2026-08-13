import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { AssessmentQuestion } from '../entities/assessment-question.entity';
import { Certificate } from '../entities/certificate.entity';
import { CertificateCounter } from '../entities/certificate-counter.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';
import {
  buildCollege,
  buildCourse,
  buildEnrollment,
  buildModule,
  buildStudent,
  FIXTURE_IDS,
} from '../testing/fixtures';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { StudentAssessmentService } from './student-assessment.service';

describe('StudentAssessmentService', () => {
  const students = createMockRepository<Student>();
  const enrollments = createMockRepository<Enrollment>();
  const courses = createMockRepository<Course>();
  const modules = createMockRepository<CourseModule>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const questions = createMockRepository<AssessmentQuestion>();
  const attempts = createMockRepository<AssessmentAttempt>();
  const certificates = createMockRepository<Certificate>();
  const dataSource = { transaction: jest.fn() };
  const courseAccess = {
    assertLearningAllowed: jest.fn().mockResolvedValue(undefined),
  };

  let service: StudentAssessmentService;

  const course = buildCourse();
  const moduleRows = [
    buildModule({
      id: 'm1-id',
      slug: 'm1',
      number: 1,
      title: 'M1',
      courseId: course.id,
    }),
    buildModule({
      id: 'm2-id',
      slug: 'm2',
      number: 2,
      title: 'M2',
      courseId: course.id,
    }),
  ];

  const bank: AssessmentQuestion[] = [
    {
      id: 'aq1',
      slug: 'fa-q01',
      sortOrder: 1,
      statement: 'Statement 1',
      correctIsTrue: false,
      feedback: 'Feedback 1',
      courseId: course.id,
      course,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'aq2',
      slug: 'fa-q02',
      sortOrder: 2,
      statement: 'Statement 2',
      correctIsTrue: true,
      feedback: 'Feedback 2',
      courseId: course.id,
      course,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        StudentAssessmentService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(Student), useValue: students },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        { provide: getRepositoryToken(Course), useValue: courses },
        { provide: getRepositoryToken(CourseModule), useValue: modules },
        {
          provide: getRepositoryToken(ModuleProgress),
          useValue: moduleProgress,
        },
        {
          provide: getRepositoryToken(AssessmentQuestion),
          useValue: questions,
        },
        {
          provide: getRepositoryToken(AssessmentAttempt),
          useValue: attempts,
        },
        { provide: getRepositoryToken(Certificate), useValue: certificates },
        { provide: CollegeCourseAccessService, useValue: courseAccess },
      ],
    }).compile();

    service = moduleRef.get(StudentAssessmentService);
  });

  function mockUnlockedAccess() {
    enrollments.findOne.mockResolvedValue(
      buildEnrollment({ studentId: FIXTURE_IDS.student, courseId: course.id }),
    );
    courses.findOne.mockResolvedValue(course);
    modules.find.mockResolvedValue(moduleRows);
    moduleProgress.find.mockResolvedValue([
      { moduleId: 'm1-id', status: 'complete' },
      { moduleId: 'm2-id', status: 'complete' },
    ]);
  }

  describe('getAssessment', () => {
    it('returns T/F prompts without answers when unlocked', async () => {
      mockUnlockedAccess();
      questions.find.mockResolvedValue(
        bank.map(
          ({ correctIsTrue: _correctIsTrue, feedback: _feedback, ...rest }) =>
            rest,
        ),
      );
      attempts.findOne.mockResolvedValue(null);
      certificates.findOne.mockResolvedValue(null);

      const result = await service.getAssessment(FIXTURE_IDS.student);

      expect(result.questionCount).toBe(2);
      expect(result.format).toBe('true_false');
      expect(result.questions[0]).toEqual({
        id: 'fa-q01',
        statement: 'Statement 1',
      });
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain('correctIsTrue');
      expect(serialized).not.toContain('feedback');
    });

    it('blocks when modules are incomplete', async () => {
      enrollments.findOne.mockResolvedValue(
        buildEnrollment({
          studentId: FIXTURE_IDS.student,
          courseId: course.id,
        }),
      );
      courses.findOne.mockResolvedValue(course);
      modules.find.mockResolvedValue(moduleRows);
      moduleProgress.find.mockResolvedValue([
        { moduleId: 'm1-id', status: 'complete' },
        { moduleId: 'm2-id', status: 'in_progress' },
      ]);

      await expect(
        service.getAssessment(FIXTURE_IDS.student),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('submitAssessment', () => {
    function mockSubmitRepos(opts?: { existingCert?: Certificate | null }) {
      const enrollmentsRepo = {
        findOne: jest.fn().mockResolvedValue(
          buildEnrollment({
            studentId: FIXTURE_IDS.student,
            courseId: course.id,
          }),
        ),
      };
      const coursesRepo = { findOne: jest.fn().mockResolvedValue(course) };
      const modulesRepo = { find: jest.fn().mockResolvedValue(moduleRows) };
      const moduleProgressRepo = {
        find: jest.fn().mockResolvedValue([
          { moduleId: 'm1-id', status: 'complete' },
          { moduleId: 'm2-id', status: 'complete' },
        ]),
      };
      const questionsRepo = { find: jest.fn().mockResolvedValue(bank) };
      const attemptsRepo = {
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn((v) => v),
        save: jest.fn(async (v) => v),
      };
      const certificatesRepo = {
        findOne: jest.fn().mockResolvedValue(opts?.existingCert ?? null),
        create: jest.fn((v) => ({
          ...v,
          issuedAt: v.issuedAt ?? new Date('2026-07-29'),
        })),
        save: jest.fn(async (v) => v),
      };

      let counter: { year: number; nextValue: string } | null = null;
      const countersRepo = {
        findOne: jest.fn(async () => counter),
        insert: jest.fn(async (row: { year: number; nextValue: string }) => {
          counter = { ...row };
        }),
        save: jest.fn(async (row: { year: number; nextValue: string }) => {
          counter = { ...row };
          return row;
        }),
      };

      const certificatesScanRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          limit: jest.fn().mockReturnThis(),
          getRawOne: jest.fn().mockResolvedValue(undefined),
        }),
      };

      dataSource.transaction.mockImplementation(async (fn) =>
        fn({
          getRepository: (entity: unknown) => {
            if (entity === Enrollment) return enrollmentsRepo;
            if (entity === Course) return coursesRepo;
            if (entity === CourseModule) return modulesRepo;
            if (entity === ModuleProgress) return moduleProgressRepo;
            if (entity === AssessmentQuestion) return questionsRepo;
            if (entity === AssessmentAttempt) return attemptsRepo;
            if (entity === Certificate) {
              // allocate uses Certificate for bootstrap scan; submit uses save/findOne
              return {
                ...certificatesRepo,
                createQueryBuilder: certificatesScanRepo.createQueryBuilder,
              };
            }
            if (entity === CertificateCounter) return countersRepo;
            return {};
          },
        }),
      );

      return { certificatesRepo, attemptsRepo };
    }

    it('issues certificate on first pass (≥80%)', async () => {
      const { certificatesRepo } = mockSubmitRepos();

      const result = await service.submitAssessment(FIXTURE_IDS.student, {
        answers: [
          { questionId: 'fa-q01', answer: false },
          { questionId: 'fa-q02', answer: true },
        ],
      });

      expect(result.passed).toBe(true);
      expect(result.percent).toBe(100);
      expect(result.retakeAllowed).toBe(true);
      expect(result.certificate?.code).toBe('AC-2026-00000001');
      expect(certificatesRepo.save).toHaveBeenCalled();
    });

    it('fails below threshold without issuing a certificate', async () => {
      const { certificatesRepo } = mockSubmitRepos();

      const result = await service.submitAssessment(FIXTURE_IDS.student, {
        answers: [
          { questionId: 'fa-q01', answer: true },
          { questionId: 'fa-q02', answer: false },
        ],
      });

      expect(result.passed).toBe(false);
      expect(result.percent).toBe(0);
      expect(result.certificate).toBeNull();
      expect(certificatesRepo.create).not.toHaveBeenCalled();
    });

    it('rejects incomplete answer sets', async () => {
      mockSubmitRepos();

      await expect(
        service.submitAssessment(FIXTURE_IDS.student, {
          answers: [{ questionId: 'fa-q01', answer: false }],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('retake updates the existing attempt instead of inserting another', async () => {
      const existingAttempt = {
        id: 'attempt-1',
        studentId: FIXTURE_IDS.student,
        courseId: course.id,
        correctCount: 0,
        total: 2,
        percent: 0,
        passed: false,
      };
      const { attemptsRepo } = mockSubmitRepos();
      attemptsRepo.findOne.mockResolvedValue(existingAttempt);

      const result = await service.submitAssessment(FIXTURE_IDS.student, {
        answers: [
          { questionId: 'fa-q01', answer: false },
          { questionId: 'fa-q02', answer: true },
        ],
      });

      expect(result.passed).toBe(true);
      expect(result.percent).toBe(100);
      expect(attemptsRepo.create).not.toHaveBeenCalled();
      expect(attemptsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'attempt-1',
          correctCount: 2,
          percent: 100,
          passed: true,
        }),
      );
    });

    it('keeps certificate when a later retake fails', async () => {
      const existingCert = {
        code: 'AC-2026-00000001',
        issuedAt: new Date('2026-07-29'),
        scorePercent: 100,
      } as Certificate;
      const { certificatesRepo, attemptsRepo } = mockSubmitRepos({
        existingCert,
      });
      attemptsRepo.findOne.mockResolvedValue({
        id: 'attempt-1',
        correctCount: 2,
        total: 2,
        percent: 100,
        passed: true,
      });

      const result = await service.submitAssessment(FIXTURE_IDS.student, {
        answers: [
          { questionId: 'fa-q01', answer: true },
          { questionId: 'fa-q02', answer: false },
        ],
      });

      expect(result.passed).toBe(false);
      expect(result.certificate?.code).toBe('AC-2026-00000001');
      expect(certificatesRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('getCertificate', () => {
    it('returns not found when none issued', async () => {
      enrollments.findOne.mockResolvedValue(
        buildEnrollment({
          studentId: FIXTURE_IDS.student,
          courseId: course.id,
        }),
      );
      certificates.findOne.mockResolvedValue(null);

      await expect(
        service.getCertificate(FIXTURE_IDS.student),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns student certificate payload', async () => {
      enrollments.findOne.mockResolvedValue(
        buildEnrollment({
          studentId: FIXTURE_IDS.student,
          courseId: course.id,
        }),
      );
      certificates.findOne.mockResolvedValue({
        code: 'AC-2026-000001',
        scorePercent: 85,
        modulesCompleted: 4,
        modulesTotal: 4,
        issuedAt: new Date('2026-07-29'),
      });
      students.findOne.mockResolvedValue(
        buildStudent({ college: buildCollege() }),
      );
      courses.findOne.mockResolvedValue(course);

      const result = await service.getCertificate(FIXTURE_IDS.student);
      expect(result.code).toBe('AC-2026-000001');
      expect(result.modulesLabel).toBe('4 / 4');
      expect(result.course.title).toBe(course.title);
    });
  });
});
