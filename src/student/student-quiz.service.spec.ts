import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { QuizQuestion } from '../entities/quiz-question.entity';
import { FIXTURE_IDS, buildModule } from '../testing/fixtures';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { StudentQuizService } from './student-quiz.service';

describe('StudentQuizService', () => {
  const modules = createMockRepository<CourseModule>();
  const enrollments = createMockRepository<Enrollment>();
  const lessons = createMockRepository<Lesson>();
  const lessonProgress = createMockRepository<LessonProgress>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const questions = createMockRepository<QuizQuestion>();
  const dataSource = { transaction: jest.fn() };
  const courseAccess = {
    assertLearningAllowed: jest.fn().mockResolvedValue(undefined),
  };

  let service: StudentQuizService;

  const module = buildModule({
    id: FIXTURE_IDS.module2,
    slug: 'm2',
    number: 2,
    title: 'STIs & prevention',
    courseId: FIXTURE_IDS.course,
  });

  const bank: QuizQuestion[] = [
    {
      id: 'qq1',
      slug: 'm2-q1',
      sortOrder: 1,
      prompt: 'Q1?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'c', label: 'C' },
      ],
      correctOptionId: 'c',
      notQuite: 'Try again',
      moduleId: module.id,
      module: module,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'qq2',
      slug: 'm2-q2',
      sortOrder: 2,
      prompt: 'Q2?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      correctOptionId: 'b',
      notQuite: 'Nope',
      moduleId: module.id,
      module: module,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        StudentQuizService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(CourseModule), useValue: modules },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        { provide: getRepositoryToken(Lesson), useValue: lessons },
        {
          provide: getRepositoryToken(LessonProgress),
          useValue: lessonProgress,
        },
        {
          provide: getRepositoryToken(ModuleProgress),
          useValue: moduleProgress,
        },
        { provide: getRepositoryToken(QuizQuestion), useValue: questions },
        { provide: CollegeCourseAccessService, useValue: courseAccess },
      ],
    }).compile();

    service = moduleRef.get(StudentQuizService);
  });

  describe('getQuiz', () => {
    it('returns questions without correct answers', async () => {
      modules.findOne.mockResolvedValue(module);
      enrollments.exist.mockResolvedValue(true);
      lessons.find.mockResolvedValue([{ id: 'l1' }, { id: 'l2' }]);
      lessonProgress.count.mockResolvedValue(2);
      questions.find.mockResolvedValue(
        bank.map(
          ({
            correctOptionId: _correctOptionId,
            notQuite: _notQuite,
            ...rest
          }) => rest,
        ),
      );
      moduleProgress.findOne.mockResolvedValue({ quizScore: null });

      const result = await service.getQuiz(FIXTURE_IDS.student, 'm2');

      expect(result.questionCount).toBe(2);
      expect(result.questions[0]).toEqual({
        id: 'm2-q1',
        prompt: 'Q1?',
        options: bank[0].options,
      });
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain('correctOptionId');
      expect(serialized).not.toContain('notQuite');
      expect(serialized).not.toContain(module.id);
    });

    it('rejects invalid slug as not found', async () => {
      await expect(
        service.getQuiz(FIXTURE_IDS.student, '../etc/passwd'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(modules.findOne).not.toHaveBeenCalled();
    });

    it('hides quiz from non-enrolled students', async () => {
      modules.findOne.mockResolvedValue(module);
      enrollments.exist.mockResolvedValue(false);

      await expect(
        service.getQuiz(FIXTURE_IDS.student, 'm2'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('blocks quiz when lessons are incomplete', async () => {
      modules.findOne.mockResolvedValue(module);
      enrollments.exist.mockResolvedValue(true);
      lessons.find.mockResolvedValue([{ id: 'l1' }, { id: 'l2' }]);
      lessonProgress.count.mockResolvedValue(1);

      await expect(
        service.getQuiz(FIXTURE_IDS.student, 'm2'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('submitQuiz', () => {
    function mockTransactionRepos() {
      const modulesRepo = {
        findOne: jest
          .fn()
          .mockResolvedValueOnce(module)
          .mockResolvedValueOnce(
            buildModule({
              id: FIXTURE_IDS.module1,
              slug: 'm3',
              number: 3,
              title: 'Consent',
              courseId: FIXTURE_IDS.course,
            }),
          ),
      };
      const enrollmentsRepo = { exist: jest.fn().mockResolvedValue(true) };
      const lessonsRepo = {
        find: jest.fn().mockResolvedValue([{ id: 'l1' }, { id: 'l2' }]),
        findOne: jest.fn().mockResolvedValue({
          id: 'next-l1',
          slug: 'm3-l1',
          title: 'First lesson',
        }),
      };
      const lessonProgressRepo = {
        count: jest.fn().mockResolvedValue(2),
        findOne: jest.fn().mockResolvedValue({
          status: 'locked',
          progressPercent: 0,
        }),
        save: jest.fn(async (v) => v),
        create: jest.fn((v) => v),
      };
      const moduleProgressRepo = {
        findOne: jest
          .fn()
          .mockResolvedValueOnce({
            studentId: FIXTURE_IDS.student,
            moduleId: module.id,
            status: 'in_progress',
            lessonsDone: 2,
            quizScore: null,
          })
          .mockResolvedValueOnce({
            studentId: FIXTURE_IDS.student,
            moduleId: FIXTURE_IDS.module1,
            status: 'locked',
            lessonsDone: 0,
            quizScore: null,
          }),
        save: jest.fn(async (v) => v),
        create: jest.fn((v) => v),
      };
      const questionsRepo = {
        find: jest.fn().mockResolvedValue(bank),
      };

      dataSource.transaction.mockImplementation(async (fn) =>
        fn({
          getRepository: (entity: unknown) => {
            if (entity === CourseModule) return modulesRepo;
            if (entity === Enrollment) return enrollmentsRepo;
            if (entity === Lesson) return lessonsRepo;
            if (entity === LessonProgress) return lessonProgressRepo;
            if (entity === ModuleProgress) return moduleProgressRepo;
            if (entity === QuizQuestion) return questionsRepo;
            return {};
          },
        }),
      );

      return { moduleProgressRepo, lessonProgressRepo };
    }

    it('grades answers, stores aggregate score, unlocks next module', async () => {
      const { moduleProgressRepo } = mockTransactionRepos();

      const result = await service.submitQuiz(FIXTURE_IDS.student, 'm2', {
        answers: [
          { questionId: 'm2-q1', optionId: 'c' },
          { questionId: 'm2-q2', optionId: 'a' },
        ],
      });

      expect(result.score).toBe('1 / 2');
      expect(result.correctCount).toBe(1);
      expect(result.results[0].correct).toBe(true);
      expect(result.results[1].correct).toBe(false);
      expect(result.results[1].notQuite).toBe('Nope');
      expect(result.nextModule).toEqual(expect.objectContaining({ id: 'm3' }));
      expect(moduleProgressRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'complete',
          quizScore: '1 / 2',
        }),
      );
    });

    it('rejects incomplete answer sets', async () => {
      mockTransactionRepos();

      await expect(
        service.submitQuiz(FIXTURE_IDS.student, 'm2', {
          answers: [{ questionId: 'm2-q1', optionId: 'c' }],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects invalid option ids', async () => {
      mockTransactionRepos();

      await expect(
        service.submitQuiz(FIXTURE_IDS.student, 'm2', {
          answers: [
            { questionId: 'm2-q1', optionId: 'z' },
            { questionId: 'm2-q2', optionId: 'b' },
          ],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects duplicate question answers', async () => {
      mockTransactionRepos();

      await expect(
        service.submitQuiz(FIXTURE_IDS.student, 'm2', {
          answers: [
            { questionId: 'm2-q1', optionId: 'c' },
            { questionId: 'm2-q1', optionId: 'a' },
          ],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
