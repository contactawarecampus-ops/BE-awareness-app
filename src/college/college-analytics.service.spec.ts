import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockCache } from '../common/testing/mock-cache';
import { createMockRepository } from '../common/testing/mock-repository';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeCacheService } from './college-cache.service';

describe('CollegeAnalyticsService', () => {
  let service: CollegeAnalyticsService;
  const enrollments = createMockRepository<Enrollment>();
  const courses = createMockRepository<Course>();
  const courseModules = createMockRepository<CourseModule>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const certificates = createMockRepository<Certificate>();
  const attempts = createMockRepository<AssessmentAttempt>();
  const mockCache = createMockCache();
  const config = {
    get: (_key: string, fallback?: string | number) => fallback,
  };

  const course = {
    id: 'course-1',
    slug: HIV_COURSE_SLUG,
    title: 'HIV & Sexual Health Awareness',
    status: 'available',
  } as Course;

  const modules = [
    { id: 'm1', number: 1, title: 'M1' },
    { id: 'm2', number: 2, title: 'M2' },
    { id: 'm3', number: 3, title: 'M3' },
    { id: 'm4', number: 4, title: 'M4' },
  ] as CourseModule[];

  beforeEach(async () => {
    jest.clearAllMocks();
    mockCache.store.clear();
    const cacheService = new CollegeCacheService(
      mockCache as never,
      config as never,
    );
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeAnalyticsService,
        { provide: CollegeCacheService, useValue: cacheService },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        { provide: getRepositoryToken(Course), useValue: courses },
        { provide: getRepositoryToken(CourseModule), useValue: courseModules },
        {
          provide: getRepositoryToken(ModuleProgress),
          useValue: moduleProgress,
        },
        { provide: getRepositoryToken(Certificate), useValue: certificates },
        { provide: getRepositoryToken(AssessmentAttempt), useValue: attempts },
      ],
    }).compile();

    service = moduleRef.get(CollegeAnalyticsService);
    courses.findOne.mockResolvedValue(course);
    courseModules.find.mockResolvedValue(modules);
    courses.find.mockResolvedValue([course]);
    moduleProgress.find.mockResolvedValue([]);
    certificates.find.mockResolvedValue([]);
    attempts.find.mockResolvedValue([]);
  });

  function mockEnrolled(students: Partial<Student>[]) {
    const qb = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(
        students.map((s) => ({
          studentId: s.id,
          courseId: course.id,
          student: s as Student,
        })),
      ),
    };
    enrollments.createQueryBuilder.mockReturnValue(qb as never);
  }

  it('builds funnel, departments, and summary in one snapshot', async () => {
    mockEnrolled([
      { id: 's1', department: 'B.Sc Nursing' },
      { id: 's2', department: 'B.E' },
      { id: 's3', department: 'B.E' },
    ]);

    moduleProgress.find.mockResolvedValue([
      { studentId: 's1', moduleId: 'm1', status: 'complete' },
      { studentId: 's1', moduleId: 'm2', status: 'complete' },
      { studentId: 's1', moduleId: 'm3', status: 'complete' },
      { studentId: 's1', moduleId: 'm4', status: 'complete' },
      { studentId: 's2', moduleId: 'm1', status: 'complete' },
      { studentId: 's2', moduleId: 'm2', status: 'complete' },
      { studentId: 's3', moduleId: 'm1', status: 'in_progress' },
    ]);
    certificates.find.mockResolvedValue([{ studentId: 's1' }]);

    const result = await service.getAnalytics('college-1', {});

    expect(result.summary).toEqual({
      enrolled: 3,
      startedCount: 3,
      startedPct: 100,
      completedCount: 1,
      completedPct: 33,
      passedCount: 1,
      passedPct: 33,
    });
    expect(result.funnel.map((s) => s.value)).toEqual([3, 2, 2, 1, 1, 1]);
    expect(result.byDepartment.find((d) => d.name === 'B.E')?.warn).toBe(true);

    enrollments.createQueryBuilder.mockClear();
    await service.getAnalytics('college-1', {});
    expect(enrollments.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('returns empty analytics when nobody is enrolled', async () => {
    mockEnrolled([]);
    const result = await service.getAnalytics('college-1', {});
    expect(result.summary.enrolled).toBe(0);
    expect(result.summary.startedPct).toBe(0);
    expect(result.byDepartment).toEqual([]);
  });

  it('holds government-facing summary invariants', async () => {
    mockEnrolled([
      { id: 's1', department: 'Nursing' },
      { id: 's2', department: 'Nursing' },
      { id: 's3', department: 'B.E' },
      { id: 's4', department: 'B.E' },
      { id: 's5', department: null },
    ]);
    // s1: all modules + cert → completed + passed
    // s2: all modules, no cert → completed only
    // s3: pass without all modules → completed + passed
    // s4: in progress only → started
    // s5: no progress → enrolled only
    moduleProgress.find.mockResolvedValue([
      { studentId: 's1', moduleId: 'm1', status: 'complete' },
      { studentId: 's1', moduleId: 'm2', status: 'complete' },
      { studentId: 's1', moduleId: 'm3', status: 'complete' },
      { studentId: 's1', moduleId: 'm4', status: 'complete' },
      { studentId: 's2', moduleId: 'm1', status: 'complete' },
      { studentId: 's2', moduleId: 'm2', status: 'complete' },
      { studentId: 's2', moduleId: 'm3', status: 'complete' },
      { studentId: 's2', moduleId: 'm4', status: 'complete' },
      { studentId: 's4', moduleId: 'm1', status: 'in_progress' },
    ]);
    certificates.find.mockResolvedValue([{ studentId: 's1' }]);
    attempts.find.mockResolvedValue([{ studentId: 's3' }]);

    const { summary, funnel, byDepartment } = await service.getAnalytics(
      'college-1',
      {},
    );

    expect(summary.enrolled).toBe(5);
    expect(summary.startedCount).toBe(4); // s1–s4
    expect(summary.completedCount).toBe(3); // s1, s2, s3
    expect(summary.passedCount).toBe(2); // s1, s3

    // Counts never exceed enrolled; cascade: passed ≤ completed ≤ started ≤ enrolled
    expect(summary.startedCount).toBeLessThanOrEqual(summary.enrolled);
    expect(summary.completedCount).toBeLessThanOrEqual(summary.startedCount);
    expect(summary.passedCount).toBeLessThanOrEqual(summary.completedCount);

    expect(summary.startedPct).toBe(80);
    expect(summary.completedPct).toBe(60);
    expect(summary.passedPct).toBe(40);

    // Funnel head = enrolled; certified tail = passed
    expect(funnel[0].value).toBe(summary.enrolled);
    expect(funnel[funnel.length - 1].value).toBe(summary.passedCount);

    const deptEnrolled = byDepartment.reduce((n, d) => n + d.enrolled, 0);
    expect(deptEnrolled).toBe(summary.enrolled);
    expect(byDepartment.find((d) => d.name === 'Unspecified')?.enrolled).toBe(
      1,
    );
  });

  it('throws when course is missing', async () => {
    courses.findOne.mockResolvedValue(null);
    await expect(
      service.getAnalytics('college-1', { course: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
