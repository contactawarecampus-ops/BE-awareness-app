import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import {
  buildCourse,
  buildLesson,
  buildModule,
  FIXTURE_IDS,
} from '../testing/fixtures';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { StudentContentCacheService } from './student-content-cache.service';
import { StudentLessonsService } from './student-lessons.service';

describe('StudentLessonsService', () => {
  let service: StudentLessonsService;
  const lessons = createMockRepository<Lesson>();
  const modules = createMockRepository<CourseModule>();
  const enrollments = createMockRepository<Enrollment>();
  const lessonProgress = createMockRepository<LessonProgress>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const courseAccess = {
    assertLearningAllowed: jest.fn().mockResolvedValue(undefined),
  };
  const contentCache = {
    getOrSetLessonShell: jest.fn(
      async (_slug: string, factory: () => Promise<unknown>) => factory(),
    ),
    getOrSetResources: jest.fn(),
    getOrSetFaq: jest.fn(),
    getOrSetCourseCurriculum: jest.fn(),
    invalidateContent: jest.fn(),
  };

  const qb = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    lessons.createQueryBuilder = jest.fn().mockReturnValue(qb);
    contentCache.getOrSetLessonShell.mockImplementation(
      async (_slug: string, factory: () => Promise<unknown>) => factory(),
    );

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        StudentLessonsService,
        { provide: DataSource, useValue: { transaction: jest.fn() } },
        { provide: getRepositoryToken(Lesson), useValue: lessons },
        { provide: getRepositoryToken(CourseModule), useValue: modules },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        {
          provide: getRepositoryToken(LessonProgress),
          useValue: lessonProgress,
        },
        {
          provide: getRepositoryToken(ModuleProgress),
          useValue: moduleProgress,
        },
        { provide: StudentContentCacheService, useValue: contentCache },
        { provide: CollegeCourseAccessService, useValue: courseAccess },
      ],
    }).compile();

    service = moduleRef.get(StudentLessonsService);
  });

  function buildCurrentLessonGraph() {
    const course = buildCourse();
    const module = buildModule({
      id: FIXTURE_IDS.module2,
      slug: 'm2',
      number: 2,
      title: 'Sexual health & STIs',
      courseId: course.id,
      reviewState: 'pending',
    });
    (module as CourseModule & { courseId: string }).courseId = course.id;

    const l1 = buildLesson({
      id: FIXTURE_IDS.lessonM2L1,
      slug: 'm2-l1',
      title: 'What STIs are',
      sortOrder: 1,
      moduleId: module.id,
      minutes: 3,
      body: ['Intro'],
      callout: null,
      tryIt: null,
    });
    const l2 = buildLesson({
      id: FIXTURE_IDS.lessonM2L2,
      slug: 'm2-l2',
      title: 'Why many STIs have no symptoms at all',
      sortOrder: 2,
      moduleId: module.id,
      minutes: 4,
      body: ['Many STIs are asymptomatic.'],
      callout: 'Absence of symptoms is not evidence of absence of infection.',
      tryIt: {
        prompt: 'Prompt?',
        options: [
          { id: 'a', label: 'A', correct: true, feedback: 'yes' },
          { id: 'b', label: 'B', correct: false, feedback: 'no' },
        ],
      },
    });

    return { course, module, l1, l2 };
  }

  describe('getLesson', () => {
    it('returns content + module nav for an unlocked lesson', async () => {
      const { course, module, l1, l2 } = buildCurrentLessonGraph();
      const lessonEntity = {
        ...l2,
        module: { ...module, courseId: course.id, course },
      };
      qb.getOne.mockResolvedValue(lessonEntity);
      enrollments.exist = jest.fn().mockResolvedValue(true);
      lessons.find.mockResolvedValue([l1, l2]);
      lessonProgress.find.mockResolvedValue([
        {
          lessonId: l1.id,
          status: 'done',
          progressPercent: 100,
          minutesRemaining: 0,
        },
        {
          lessonId: l2.id,
          status: 'current',
          progressPercent: 58,
          minutesRemaining: 4,
        },
      ]);

      const result = await service.getLesson(FIXTURE_IDS.student, 'm2-l2');

      expect(result.lesson.id).toBe('m2-l2');
      expect(result.lesson.callout).toEqual(
        expect.objectContaining({
          title: 'Worth remembering',
          body: expect.stringContaining('Absence of symptoms'),
        }),
      );
      expect(result.lesson.tryIt?.options).toHaveLength(2);
      expect(result.module.lessonNumber).toBe(2);
      expect(result.module.lessons).toHaveLength(2);
      expect(result.nextLesson).toBeNull();
      expect(result.quizAvailable).toBe(false);
      expect(enrollments.exist).toHaveBeenCalledWith({
        where: { studentId: FIXTURE_IDS.student, courseId: course.id },
      });
    });

    it('rejects locked lessons', async () => {
      const { course, module, l2 } = buildCurrentLessonGraph();
      qb.getOne.mockResolvedValue({
        ...l2,
        module: { ...module, courseId: course.id },
      });
      enrollments.exist = jest.fn().mockResolvedValue(true);
      lessons.find.mockResolvedValue([l2]);
      lessonProgress.find.mockResolvedValue([
        {
          lessonId: l2.id,
          status: 'locked',
          progressPercent: 0,
          minutesRemaining: null,
        },
      ]);

      await expect(
        service.getLesson(FIXTURE_IDS.student, 'm2-l2'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects unknown slug shapes as not found', async () => {
      await expect(
        service.getLesson(FIXTURE_IDS.student, '../etc/passwd'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(lessons.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('rejects when student is not enrolled without revealing lesson exists', async () => {
      const { course, module, l2 } = buildCurrentLessonGraph();
      qb.getOne.mockResolvedValue({
        ...l2,
        module: { ...module, courseId: course.id },
      });
      enrollments.exist = jest.fn().mockResolvedValue(false);

      await expect(
        service.getLesson(FIXTURE_IDS.student, 'm2-l2'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('allows re-reading an already completed lesson', async () => {
      const { course, module, l1, l2 } = buildCurrentLessonGraph();
      qb.getOne.mockResolvedValue({
        ...l1,
        module: { ...module, courseId: course.id },
      });
      enrollments.exist = jest.fn().mockResolvedValue(true);
      lessons.find.mockResolvedValue([l1, l2]);
      lessonProgress.find.mockResolvedValue([
        {
          lessonId: l1.id,
          status: 'done',
          progressPercent: 100,
          minutesRemaining: 0,
        },
        {
          lessonId: l2.id,
          status: 'current',
          progressPercent: 0,
          minutesRemaining: 4,
        },
      ]);

      const result = await service.getLesson(FIXTURE_IDS.student, 'm2-l1');
      expect(result.lesson.status).toBe('done');
      expect(result.nextLesson?.id).toBe('m2-l2');
    });

    it.each([
      '',
      ' ',
      'm2 l3',
      'm2;drop',
      "m2' OR '1'='1",
      '../../etc/passwd',
      'm2-l3%00',
      'a'.repeat(65),
      '<script>',
      'm2/l3',
    ])('rejects hostile slug %j', async (slug) => {
      await expect(
        service.getLesson(FIXTURE_IDS.student, slug),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(lessons.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('never returns internal lesson UUID in the public payload', async () => {
      const { course, module, l1, l2 } = buildCurrentLessonGraph();
      qb.getOne.mockResolvedValue({
        ...l2,
        module: { ...module, courseId: course.id },
      });
      enrollments.exist = jest.fn().mockResolvedValue(true);
      lessons.find.mockResolvedValue([l1, l2]);
      lessonProgress.find.mockResolvedValue([
        {
          lessonId: l2.id,
          status: 'current',
          progressPercent: 10,
          minutesRemaining: 3,
        },
      ]);

      const result = await service.getLesson(FIXTURE_IDS.student, 'm2-l2');
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain(l2.id);
      expect(serialized).not.toContain(course.id);
      expect(result.lesson.id).toBe('m2-l2');
    });
  });

  describe('completeLesson', () => {
    it('marks done, unlocks next, and updates module progress', async () => {
      const { course, module, l1, l2 } = buildCurrentLessonGraph();
      const progressRepo = {
        findOne: jest
          .fn()
          .mockResolvedValueOnce({
            studentId: FIXTURE_IDS.student,
            lessonId: l1.id,
            status: 'current',
            progressPercent: 40,
            minutesRemaining: 2,
            completedAt: null,
          })
          .mockResolvedValueOnce({
            studentId: FIXTURE_IDS.student,
            lessonId: l2.id,
            status: 'locked',
            progressPercent: 0,
            minutesRemaining: null,
            completedAt: null,
          }),
        save: jest.fn(async (v) => v),
        create: jest.fn((v) => v),
        count: jest.fn().mockResolvedValue(1),
      };
      const moduleProgressRepo = {
        findOne: jest.fn().mockResolvedValue({
          studentId: FIXTURE_IDS.student,
          moduleId: module.id,
          status: 'in_progress',
          lessonsDone: 0,
          quizScore: null,
        }),
        save: jest.fn(async (v) => v),
        create: jest.fn((v) => v),
      };
      const lessonsRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          innerJoinAndSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          getOne: jest.fn().mockResolvedValue({
            ...l1,
            module: { ...module, courseId: course.id },
          }),
        }),
        find: jest.fn().mockResolvedValue([l1, l2]),
      };

      const dataSource = {
        transaction: jest.fn(async (fn) =>
          fn({
            getRepository: (entity: unknown) => {
              if (entity === Lesson) return lessonsRepo;
              if (entity === LessonProgress) return progressRepo;
              if (entity === ModuleProgress) return moduleProgressRepo;
              if (entity === Enrollment) {
                return { exist: jest.fn().mockResolvedValue(true) };
              }
              return {};
            },
          }),
        ),
      };

      const moduleRef: TestingModule = await Test.createTestingModule({
        providers: [
          StudentLessonsService,
          { provide: DataSource, useValue: dataSource },
          { provide: getRepositoryToken(Lesson), useValue: lessons },
          { provide: getRepositoryToken(CourseModule), useValue: modules },
          { provide: getRepositoryToken(Enrollment), useValue: enrollments },
          {
            provide: getRepositoryToken(LessonProgress),
            useValue: lessonProgress,
          },
          {
            provide: getRepositoryToken(ModuleProgress),
            useValue: moduleProgress,
          },
          { provide: StudentContentCacheService, useValue: contentCache },
          { provide: CollegeCourseAccessService, useValue: courseAccess },
        ],
      }).compile();

      const svc = moduleRef.get(StudentLessonsService);
      const result = await svc.completeLesson(FIXTURE_IDS.student, 'm2-l1');

      expect(result.status).toBe('done');
      expect(result.nextLesson).toEqual(
        expect.objectContaining({ id: 'm2-l2', status: 'current' }),
      );
      expect(result.quizUnlocked).toBe(false);
      expect(progressRepo.save).toHaveBeenCalled();
      expect(moduleProgressRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ lessonsDone: 1 }),
      );
    });

    it('rejects complete when not enrolled (generic not found)', async () => {
      const { course, module, l1 } = buildCurrentLessonGraph();
      const dataSource = {
        transaction: jest.fn(async (fn) =>
          fn({
            getRepository: (entity: unknown) => {
              if (entity === Lesson) {
                return {
                  createQueryBuilder: jest.fn().mockReturnValue({
                    innerJoinAndSelect: jest.fn().mockReturnThis(),
                    where: jest.fn().mockReturnThis(),
                    getOne: jest.fn().mockResolvedValue({
                      ...l1,
                      module: { ...module, courseId: course.id },
                    }),
                  }),
                };
              }
              if (entity === Enrollment) {
                return { exist: jest.fn().mockResolvedValue(false) };
              }
              return {};
            },
          }),
        ),
      };

      const moduleRef = await Test.createTestingModule({
        providers: [
          StudentLessonsService,
          { provide: DataSource, useValue: dataSource },
          { provide: getRepositoryToken(Lesson), useValue: lessons },
          { provide: getRepositoryToken(CourseModule), useValue: modules },
          { provide: getRepositoryToken(Enrollment), useValue: enrollments },
          {
            provide: getRepositoryToken(LessonProgress),
            useValue: lessonProgress,
          },
          {
            provide: getRepositoryToken(ModuleProgress),
            useValue: moduleProgress,
          },
          { provide: StudentContentCacheService, useValue: contentCache },
          { provide: CollegeCourseAccessService, useValue: courseAccess },
        ],
      }).compile();

      await expect(
        moduleRef
          .get(StudentLessonsService)
          .completeLesson(FIXTURE_IDS.student, 'm2-l1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects complete on locked lesson', async () => {
      const { course, module, l2 } = buildCurrentLessonGraph();
      const progressRepo = {
        findOne: jest.fn().mockResolvedValue({
          studentId: FIXTURE_IDS.student,
          lessonId: l2.id,
          status: 'locked',
        }),
        save: jest.fn(),
      };
      const dataSource = {
        transaction: jest.fn(async (fn) =>
          fn({
            getRepository: (entity: unknown) => {
              if (entity === Lesson) {
                return {
                  createQueryBuilder: jest.fn().mockReturnValue({
                    innerJoinAndSelect: jest.fn().mockReturnThis(),
                    where: jest.fn().mockReturnThis(),
                    getOne: jest.fn().mockResolvedValue({
                      ...l2,
                      module: { ...module, courseId: course.id },
                    }),
                  }),
                };
              }
              if (entity === Enrollment) {
                return { exist: jest.fn().mockResolvedValue(true) };
              }
              if (entity === LessonProgress) return progressRepo;
              return {};
            },
          }),
        ),
      };

      const moduleRef = await Test.createTestingModule({
        providers: [
          StudentLessonsService,
          { provide: DataSource, useValue: dataSource },
          { provide: getRepositoryToken(Lesson), useValue: lessons },
          { provide: getRepositoryToken(CourseModule), useValue: modules },
          { provide: getRepositoryToken(Enrollment), useValue: enrollments },
          {
            provide: getRepositoryToken(LessonProgress),
            useValue: lessonProgress,
          },
          {
            provide: getRepositoryToken(ModuleProgress),
            useValue: moduleProgress,
          },
          { provide: StudentContentCacheService, useValue: contentCache },
          { provide: CollegeCourseAccessService, useValue: courseAccess },
        ],
      }).compile();

      await expect(
        moduleRef
          .get(StudentLessonsService)
          .completeLesson(FIXTURE_IDS.student, 'm2-l2'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(progressRepo.save).not.toHaveBeenCalled();
    });

    it('is idempotent when lesson is already done', async () => {
      const { course, module, l1, l2 } = buildCurrentLessonGraph();
      const progressRepo = {
        findOne: jest
          .fn()
          .mockResolvedValueOnce({
            studentId: FIXTURE_IDS.student,
            lessonId: l1.id,
            status: 'done',
            progressPercent: 100,
            minutesRemaining: 0,
            completedAt: new Date(),
          })
          .mockResolvedValueOnce({
            studentId: FIXTURE_IDS.student,
            lessonId: l2.id,
            status: 'current',
            progressPercent: 0,
            minutesRemaining: null,
            completedAt: null,
          }),
        save: jest.fn(async (v) => v),
        create: jest.fn((v) => v),
        count: jest.fn().mockResolvedValue(1),
      };
      const moduleProgressRepo = {
        findOne: jest.fn().mockResolvedValue({
          studentId: FIXTURE_IDS.student,
          moduleId: module.id,
          status: 'in_progress',
          lessonsDone: 1,
          quizScore: null,
        }),
        save: jest.fn(async (v) => v),
        create: jest.fn((v) => v),
      };
      const lessonsRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          innerJoinAndSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          getOne: jest.fn().mockResolvedValue({
            ...l1,
            module: { ...module, courseId: course.id },
          }),
        }),
        find: jest.fn().mockResolvedValue([l1, l2]),
      };

      const dataSource = {
        transaction: jest.fn(async (fn) =>
          fn({
            getRepository: (entity: unknown) => {
              if (entity === Lesson) return lessonsRepo;
              if (entity === LessonProgress) return progressRepo;
              if (entity === ModuleProgress) return moduleProgressRepo;
              if (entity === Enrollment) {
                return { exist: jest.fn().mockResolvedValue(true) };
              }
              return {};
            },
          }),
        ),
      };

      const moduleRef = await Test.createTestingModule({
        providers: [
          StudentLessonsService,
          { provide: DataSource, useValue: dataSource },
          { provide: getRepositoryToken(Lesson), useValue: lessons },
          { provide: getRepositoryToken(CourseModule), useValue: modules },
          { provide: getRepositoryToken(Enrollment), useValue: enrollments },
          {
            provide: getRepositoryToken(LessonProgress),
            useValue: lessonProgress,
          },
          {
            provide: getRepositoryToken(ModuleProgress),
            useValue: moduleProgress,
          },
          { provide: StudentContentCacheService, useValue: contentCache },
          { provide: CollegeCourseAccessService, useValue: courseAccess },
        ],
      }).compile();

      const result = await moduleRef
        .get(StudentLessonsService)
        .completeLesson(FIXTURE_IDS.student, 'm2-l1');

      expect(result.status).toBe('done');
      // Already done — do not rewrite the completed lesson progress row
      expect(progressRepo.save).not.toHaveBeenCalled();
      expect(moduleProgressRepo.save).toHaveBeenCalled();
    });
  });
});
