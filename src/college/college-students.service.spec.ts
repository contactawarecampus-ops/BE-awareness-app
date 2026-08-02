import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockCache } from '../common/testing/mock-cache';
import { createMockRepository } from '../common/testing/mock-repository';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeCacheService } from './college-cache.service';
import { CollegeStudentsService } from './college-students.service';

describe('CollegeStudentsService', () => {
  let service: CollegeStudentsService;
  const students = createMockRepository<Student>();
  const enrollments = createMockRepository<Enrollment>();
  const courses = createMockRepository<Course>();
  const courseModules = createMockRepository<CourseModule>();
  const mockCache = createMockCache();
  const config = {
    get: (_key: string, fallback?: string | number) => fallback,
  };
  let cacheService: CollegeCacheService;

  const course = {
    id: 'course-1',
    slug: HIV_COURSE_SLUG,
    title: 'HIV & Sexual Health Awareness',
    status: 'available',
  } as Course;

  type RawRow = {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    department: string | null;
    year: string | null;
    modulesDone: number;
    status: string;
    certificateCode: string | null;
  };

  function mockDistinctQueries(
    departments: string[] = ['B.Sc Nursing'],
    years: string[] = ['2'],
  ) {
    const makeQb = (rows: Array<Record<string, string>>) => ({
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue(rows),
    });
    students.createQueryBuilder
      .mockReturnValueOnce(
        makeQb(departments.map((department) => ({ department }))) as never,
      )
      .mockReturnValueOnce(makeQb(years.map((year) => ({ year }))) as never);
  }

  function mockRosterQueries(rows: RawRow[], total = rows.length) {
    let call = 0;
    enrollments.createQueryBuilder.mockImplementation(() => {
      call += 1;
      const qb: Record<string, jest.Mock> = {};
      const self = () => qb;
      for (const method of [
        'innerJoin',
        'leftJoin',
        'where',
        'andWhere',
        'setParameter',
        'select',
        'addSelect',
        'orderBy',
        'addOrderBy',
        'offset',
        'limit',
      ]) {
        qb[method] = jest.fn(self);
      }
      qb.getRawOne = jest.fn().mockResolvedValue({ cnt: String(total) });
      qb.getRawMany = jest.fn().mockResolvedValue(rows);
      return qb;
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    mockCache.store.clear();
    cacheService = new CollegeCacheService(
      mockCache as never,
      config as never,
    );

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeStudentsService,
        { provide: CollegeCacheService, useValue: cacheService },
        { provide: getRepositoryToken(Student), useValue: students },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        { provide: getRepositoryToken(Course), useValue: courses },
        { provide: getRepositoryToken(CourseModule), useValue: courseModules },
      ],
    }).compile();

    service = moduleRef.get(CollegeStudentsService);

    courses.findOne.mockResolvedValue(course);
    courseModules.count.mockResolvedValue(4);
    courseModules.find.mockResolvedValue([
      { id: 'm1' },
      { id: 'm2' },
      { id: 'm3' },
      { id: 'm4' },
    ]);
    courses.find.mockResolvedValue([course]);
  });

  it('lists enrolled students from SQL roster rows with pagination', async () => {
    mockRosterQueries([
      {
        id: 'st-1',
        firstName: 'Ananya',
        lastName: 'Rao',
        email: 'ananya@demo.edu',
        department: 'B.Sc Nursing',
        year: '2',
        modulesDone: 4,
        status: 'certified',
        certificateCode: 'AC-2026-000001',
      },
      {
        id: 'st-2',
        firstName: 'Rahul',
        lastName: 'Kulkarni',
        email: 'rahul@demo.edu',
        department: 'B.E',
        year: '3',
        modulesDone: 1,
        status: 'in_progress',
        certificateCode: null,
      },
    ]);
    mockDistinctQueries();

    const result = await service.listStudents('college-1', {
      page: 1,
      pageSize: 20,
    });

    expect(result.pagination.total).toBe(2);
    expect(result.students[0]).toEqual(
      expect.objectContaining({
        id: 'st-1',
        status: 'certified',
        modulesDone: 4,
        modulesTotal: 4,
        certificateCode: 'AC-2026-000001',
      }),
    );
    expect(result.students[1].status).toBe('in_progress');
    expect(result.applied.course).toBe(HIV_COURSE_SLUG);
    expect(enrollments.createQueryBuilder).toHaveBeenCalled();
  });

  it('defaults to the HIV programme when course is omitted or blank', async () => {
    mockRosterQueries([]);
    mockDistinctQueries([], []);
    await service.listStudents('college-1', { course: '   ' });
    expect(courses.findOne).toHaveBeenCalledWith({
      where: { slug: HIV_COURSE_SLUG },
    });
  });

  it('returns empty page when college has no enrolments', async () => {
    mockRosterQueries([], 0);
    mockDistinctQueries([], []);

    const result = await service.listStudents('college-1', {});

    expect(result.students).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    });
  });

  it('clamps out-of-range page using SQL total', async () => {
    mockRosterQueries(
      Array.from({ length: 5 }, (_, i) => ({
        id: `st-${20 + i}`,
        firstName: `F${i}`,
        lastName: `L${i}`,
        email: `s${i}@demo.edu`,
        department: null,
        year: null,
        modulesDone: 0,
        status: 'not_started',
        certificateCode: null,
      })),
      25,
    );
    mockDistinctQueries([], []);

    const result = await service.listStudents('college-1', {
      page: 99,
      pageSize: 10,
    });

    expect(result.pagination).toEqual({
      page: 3,
      pageSize: 10,
      total: 25,
      totalPages: 3,
    });
    expect(result.students).toHaveLength(5);
  });

  it('uses pageSize 20 when an unsupported size sneaks through', async () => {
    mockRosterQueries([]);
    mockDistinctQueries([], []);
    const result = await service.listStudents('college-1', {
      pageSize: 99 as 20,
    });
    expect(result.pagination.pageSize).toBe(20);
  });

  it('serves a second identical query from cache', async () => {
    mockRosterQueries([
      {
        id: 'st-1',
        firstName: 'A',
        lastName: 'B',
        email: 'a@demo.edu',
        department: null,
        year: null,
        modulesDone: 0,
        status: 'not_started',
        certificateCode: null,
      },
    ]);
    mockDistinctQueries([], []);

    await service.listStudents('college-1', { page: 1, pageSize: 20 });
    const callsAfterFirst = enrollments.createQueryBuilder.mock.calls.length;

    await service.listStudents('college-1', { page: 1, pageSize: 20 });
    expect(enrollments.createQueryBuilder.mock.calls.length).toBe(
      callsAfterFirst,
    );
  });

  it('throws when course slug is unknown', async () => {
    courses.findOne.mockResolvedValue(null);
    // Still need count/list not to run — findOne fails first inside factory
    mockRosterQueries([]);
    mockDistinctQueries([], []);
    await expect(
      service.listStudents('college-1', { course: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
