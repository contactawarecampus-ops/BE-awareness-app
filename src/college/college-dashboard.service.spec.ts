import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockCache } from '../common/testing/mock-cache';
import { createMockRepository } from '../common/testing/mock-repository';
import { College } from '../entities/college.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeCacheService } from './college-cache.service';
import { CollegeDashboardService } from './college-dashboard.service';
import { CollegeStudentsService } from './college-students.service';

describe('CollegeDashboardService', () => {
  let service: CollegeDashboardService;
  const analytics = {
    getOutcomeSnapshot: jest.fn(),
  };
  const collegeStudents = {
    listStudents: jest.fn(),
  };
  const colleges = createMockRepository<College>();
  const invitations = createMockRepository<StudentInvitation>();
  const mockCache = createMockCache();
  const config = {
    get: (_key: string, fallback?: string | number) => fallback,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockCache.store.clear();
    const cacheService = new CollegeCacheService(
      mockCache as never,
      config as never,
    );
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeDashboardService,
        { provide: CollegeAnalyticsService, useValue: analytics },
        { provide: CollegeStudentsService, useValue: collegeStudents },
        { provide: CollegeCacheService, useValue: cacheService },
        { provide: getRepositoryToken(College), useValue: colleges },
        {
          provide: getRepositoryToken(StudentInvitation),
          useValue: invitations,
        },
      ],
    }).compile();

    service = moduleRef.get(CollegeDashboardService);
  });

  it('composes snapshot, invite count, and student preview', async () => {
    analytics.getOutcomeSnapshot.mockResolvedValue({
      course: {
        id: 'c1',
        slug: HIV_COURSE_SLUG,
        title: 'HIV & Sexual Health Awareness',
      },
      summary: {
        enrolled: 50,
        startedCount: 40,
        startedPct: 80,
        completedCount: 25,
        completedPct: 50,
        passedCount: 15,
        passedPct: 30,
      },
      funnel: [{ label: 'Enrolled', value: 50, warn: false }],
      byDepartment: [
        {
          name: 'B.E',
          enrolled: 10,
          completed: 4,
          pct: 40,
          warn: true,
        },
      ],
      filters: { courses: [] },
    });
    collegeStudents.listStudents.mockResolvedValue({
      students: Array.from({ length: 10 }, (_, i) => ({
        id: `s${i}`,
        firstName: 'A',
        lastName: `${i}`,
        email: `a${i}@demo.edu`,
        department: 'B.E',
        year: '2',
        modulesDone: 1,
        modulesTotal: 4,
        status: 'in_progress',
        certificateCode: null,
      })),
    });
    invitations.count.mockResolvedValue(62);
    colleges.findOne.mockResolvedValue({
      id: 'college-1',
      name: 'Demo College of Karnataka',
      emailDomain: 'democollege.edu',
    });

    const result = await service.getDashboard('college-1', {});

    expect(result.college.name).toBe('Demo College of Karnataka');
    expect(result.invited).toBe(62);
    expect(result.summary.startedPct).toBe(80);
    expect(result.studentsPreview).toHaveLength(5);
    expect(analytics.getOutcomeSnapshot).toHaveBeenCalledWith(
      'college-1',
      undefined,
    );
    expect(collegeStudents.listStudents).toHaveBeenCalledWith(
      'college-1',
      expect.objectContaining({ page: 1, pageSize: 10 }),
    );

    // Cached dashboard skips second composition
    analytics.getOutcomeSnapshot.mockClear();
    await service.getDashboard('college-1', {});
    expect(analytics.getOutcomeSnapshot).not.toHaveBeenCalled();
  });
});
