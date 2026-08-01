import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeStudentsService } from './college-students.service';

describe('CollegeStudentsService', () => {
  let service: CollegeStudentsService;
  const students = createMockRepository<Student>();
  const enrollments = createMockRepository<Enrollment>();
  const courses = createMockRepository<Course>();
  const courseModules = createMockRepository<CourseModule>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const certificates = createMockRepository<Certificate>();
  const attempts = createMockRepository<AssessmentAttempt>();

  const course = {
    id: 'course-1',
    slug: HIV_COURSE_SLUG,
    title: 'HIV & Sexual Health Awareness',
    status: 'available',
  } as Course;

  function enrollmentFor(student: Partial<Student>): Enrollment {
    return {
      id: `e-${student.id}`,
      studentId: student.id!,
      courseId: course.id,
      student: student as Student,
    } as Enrollment;
  }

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

  function mockEnrollmentQuery(rows: Enrollment[]) {
    const qb = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(rows),
    };
    enrollments.createQueryBuilder.mockReturnValue(qb as never);
    return qb;
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeStudentsService,
        { provide: getRepositoryToken(Student), useValue: students },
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
    moduleProgress.find.mockResolvedValue([]);
    certificates.find.mockResolvedValue([]);
    attempts.find.mockResolvedValue([]);
  });

  it('lists enrolled students with computed status and pagination', async () => {
    const s1 = {
      id: 'st-1',
      firstName: 'Ananya',
      lastName: 'Rao',
      email: 'ananya@demo.edu',
      department: 'B.Sc Nursing',
      year: '2',
      updatedAt: new Date('2026-08-01'),
    } as Student;
    const s2 = {
      id: 'st-2',
      firstName: 'Rahul',
      lastName: 'Kulkarni',
      email: 'rahul@demo.edu',
      department: 'B.E',
      year: '3',
      updatedAt: new Date('2026-07-01'),
    } as Student;

    mockEnrollmentQuery([enrollmentFor(s1), enrollmentFor(s2)]);
    mockDistinctQueries();
    moduleProgress.find.mockResolvedValue([
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-2', status: 'complete' },
      { studentId: 'st-2', status: 'in_progress' },
    ]);
    certificates.find.mockResolvedValue([
      { studentId: 'st-1', code: 'AC-2026-000001' },
    ]);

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
    expect(result.students[1]).toEqual(
      expect.objectContaining({
        id: 'st-2',
        status: 'in_progress',
        modulesDone: 1,
        certificateCode: null,
      }),
    );
    expect(result.applied.course).toBe(HIV_COURSE_SLUG);
    expect(result.filters.statuses).toContain('certified');
  });

  it('defaults to the HIV programme when course is omitted or blank', async () => {
    mockEnrollmentQuery([]);
    mockDistinctQueries([], []);
    await service.listStudents('college-1', { course: '   ' });
    expect(courses.findOne).toHaveBeenCalledWith({
      where: { slug: HIV_COURSE_SLUG },
    });
  });

  it('returns empty page when college has no enrolments', async () => {
    mockEnrollmentQuery([]);
    mockDistinctQueries([], []);

    const result = await service.listStudents('college-1', {});

    expect(result.students).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    });
    expect(moduleProgress.find).not.toHaveBeenCalled();
  });

  it('filters by search across name and email (case-insensitive)', async () => {
    const s1 = {
      id: 'st-1',
      firstName: 'Ananya',
      lastName: 'Rao',
      email: 'ananya@demo.edu',
      department: 'B.Sc Nursing',
      year: '2',
      updatedAt: new Date(),
    } as Student;
    const s2 = {
      id: 'st-2',
      firstName: 'Rahul',
      lastName: 'Kulkarni',
      email: 'rahul@OTHER.edu',
      department: 'B.E',
      year: '3',
      updatedAt: new Date(),
    } as Student;
    mockEnrollmentQuery([enrollmentFor(s1), enrollmentFor(s2)]);
    mockDistinctQueries();

    const byName = await service.listStudents('college-1', {
      search: '  ANANYA  ',
    });
    expect(byName.students.map((s) => s.id)).toEqual(['st-1']);

    mockEnrollmentQuery([enrollmentFor(s1), enrollmentFor(s2)]);
    mockDistinctQueries();
    const byEmail = await service.listStudents('college-1', {
      search: 'other.edu',
    });
    expect(byEmail.students.map((s) => s.id)).toEqual(['st-2']);
  });

  it('filters by department and year exactly', async () => {
    const rows = [
      enrollmentFor({
        id: 'st-1',
        firstName: 'A',
        lastName: 'One',
        email: 'a@demo.edu',
        department: 'B.E',
        year: '2',
        updatedAt: new Date(),
      } as Student),
      enrollmentFor({
        id: 'st-2',
        firstName: 'B',
        lastName: 'Two',
        email: 'b@demo.edu',
        department: 'B.E',
        year: '3',
        updatedAt: new Date(),
      } as Student),
      enrollmentFor({
        id: 'st-3',
        firstName: 'C',
        lastName: 'Three',
        email: 'c@demo.edu',
        department: 'B.Com',
        year: '2',
        updatedAt: new Date(),
      } as Student),
    ];
    mockEnrollmentQuery(rows);
    mockDistinctQueries(['B.E', 'B.Com'], ['2', '3']);

    const result = await service.listStudents('college-1', {
      department: 'B.E',
      year: '2',
    });
    expect(result.students.map((s) => s.id)).toEqual(['st-1']);
  });

  it('treats all-modules-done without pass as completed', async () => {
    const s1 = {
      id: 'st-1',
      firstName: 'Done',
      lastName: 'Student',
      email: 'done@demo.edu',
      department: null,
      year: null,
      updatedAt: new Date(),
    } as Student;
    mockEnrollmentQuery([enrollmentFor(s1)]);
    mockDistinctQueries([], []);
    moduleProgress.find.mockResolvedValue([
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-1', status: 'complete' },
      { studentId: 'st-1', status: 'complete' },
    ]);

    const result = await service.listStudents('college-1', {
      status: 'completed',
    });
    expect(result.students).toHaveLength(1);
    expect(result.students[0].status).toBe('completed');
    expect(result.students[0].certificateCode).toBeNull();
  });

  it('marks certified when assessment passed even without certificate code', async () => {
    const s1 = {
      id: 'st-1',
      firstName: 'Pass',
      lastName: 'Only',
      email: 'pass@demo.edu',
      department: null,
      year: null,
      updatedAt: new Date(),
    } as Student;
    mockEnrollmentQuery([enrollmentFor(s1)]);
    mockDistinctQueries([], []);
    attempts.find.mockResolvedValue([{ studentId: 'st-1' }]);

    const result = await service.listStudents('college-1', {
      status: 'certified',
    });
    expect(result.students).toHaveLength(1);
    expect(result.students[0].status).toBe('certified');
    expect(result.students[0].certificateCode).toBeNull();
  });

  it('clamps out-of-range page to the last page', async () => {
    const rows = Array.from({ length: 25 }, (_, i) =>
      enrollmentFor({
        id: `st-${i}`,
        firstName: `F${i}`,
        lastName: `L${i}`,
        email: `s${i}@demo.edu`,
        department: null,
        year: null,
        updatedAt: new Date(2026, 0, 25 - i),
      } as Student),
    );
    mockEnrollmentQuery(rows);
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
    mockEnrollmentQuery([]);
    mockDistinctQueries([], []);
    const result = await service.listStudents('college-1', {
      pageSize: 99 as 20,
    });
    expect(result.pagination.pageSize).toBe(20);
  });

  it('ignores locked-only progress as not_started', async () => {
    const s1 = {
      id: 'st-1',
      firstName: 'Locked',
      lastName: 'Only',
      email: 'locked@demo.edu',
      department: null,
      year: null,
      updatedAt: new Date(),
    } as Student;
    mockEnrollmentQuery([enrollmentFor(s1)]);
    mockDistinctQueries([], []);
    moduleProgress.find.mockResolvedValue([
      { studentId: 'st-1', status: 'locked' },
      { studentId: 'st-1', status: 'locked' },
    ]);

    const result = await service.listStudents('college-1', {});
    expect(result.students[0].status).toBe('not_started');
    expect(result.students[0].modulesDone).toBe(0);
  });

  it('scopes progress lookups to course modules only', async () => {
    const s1 = {
      id: 'st-1',
      firstName: 'A',
      lastName: 'B',
      email: 'a@demo.edu',
      department: null,
      year: null,
      updatedAt: new Date(),
    } as Student;
    mockEnrollmentQuery([enrollmentFor(s1)]);
    mockDistinctQueries([], []);

    await service.listStudents('college-1', {});

    expect(moduleProgress.find).toHaveBeenCalledWith({
      where: {
        studentId: expect.anything(),
        moduleId: expect.anything(),
      },
      select: ['studentId', 'status'],
    });
    expect(courseModules.find).toHaveBeenCalledWith({
      where: { courseId: course.id },
      select: ['id'],
    });
  });

  it('throws when course slug is unknown', async () => {
    courses.findOne.mockResolvedValue(null);
    await expect(
      service.listStudents('college-1', { course: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
