import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockCache } from '../common/testing/mock-cache';
import { createMockRepository } from '../common/testing/mock-repository';
import { College } from '../entities/college.entity';
import { Course } from '../entities/course.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeCacheService } from './college-cache.service';
import { CollegeReportsService } from './college-reports.service';

describe('CollegeReportsService', () => {
  let service: CollegeReportsService;
  const courses = createMockRepository<Course>();
  const colleges = createMockRepository<College>();
  const invitations = createMockRepository<StudentInvitation>();
  const analytics = {
    getOutcomeSnapshot: jest.fn(),
  };
  const mockCache = createMockCache();
  const config = {
    get: (_key: string, fallback?: string | number) => fallback,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockCache.store.clear();
    invitations.count.mockResolvedValue(42);
    const cacheService = new CollegeCacheService(
      mockCache as never,
      config as never,
    );
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeReportsService,
        { provide: CollegeAnalyticsService, useValue: analytics },
        { provide: CollegeCacheService, useValue: cacheService },
        { provide: getRepositoryToken(Course), useValue: courses },
        { provide: getRepositoryToken(College), useValue: colleges },
        {
          provide: getRepositoryToken(StudentInvitation),
          useValue: invitations,
        },
      ],
    }).compile();

    service = moduleRef.get(CollegeReportsService);
    colleges.findOne.mockResolvedValue({
      id: 'college-1',
      name: 'Demo College',
      emailDomain: 'demo.edu',
    });
  });

  it('lists all catalogue programmes with reportReady only for available', async () => {
    courses.find.mockResolvedValue([
      {
        id: 'c1',
        slug: HIV_COURSE_SLUG,
        title: 'HIV & Sexual Health Awareness',
        status: 'available',
        sortOrder: 0,
      },
      {
        id: 'c2',
        slug: 'mental-health',
        title: 'Mental Health Basics',
        status: 'coming_soon',
        sortOrder: 1,
      },
      {
        id: 'c3',
        slug: 'locked-prog',
        title: 'Locked Programme',
        status: 'locked',
        sortOrder: 2,
      },
    ]);

    const result = await service.listProgrammes('college-1');
    expect(result.college.name).toBe('Demo College');
    expect(result.programmes).toHaveLength(3);
    expect(result.programmes[0]).toEqual(
      expect.objectContaining({
        slug: HIV_COURSE_SLUG,
        reportReady: true,
        status: 'available',
      }),
    );
    expect(result.programmes[1].reportReady).toBe(false);
    expect(result.programmes[2].reportReady).toBe(false);
  });

  it('returns outcome report for an available programme', async () => {
    courses.findOne.mockResolvedValue({
      id: 'c1',
      slug: HIV_COURSE_SLUG,
      title: 'HIV & Sexual Health Awareness',
      status: 'available',
    });
    analytics.getOutcomeSnapshot.mockResolvedValue({
      course: {
        id: 'c1',
        slug: HIV_COURSE_SLUG,
        title: 'HIV & Sexual Health Awareness',
        estimatedMinutes: null,
      },
      summary: {
        enrolled: 10,
        startedCount: 8,
        startedPct: 80,
        completedCount: 5,
        completedPct: 50,
        passedCount: 3,
        passedPct: 30,
      },
      funnel: [{ label: 'Enrolled', value: 10, warn: false }],
      byDepartment: [],
      filters: { courses: [] },
    });

    const result = await service.getProgrammeReport(
      'college-1',
      HIV_COURSE_SLUG,
    );
    expect(result.summary.enrolled).toBe(10);
    expect(result.college.name).toBe('Demo College');
    expect(result.invited).toBe(42);
    expect(result.reportMetrics.certificatesIssued).toBe(3);
    expect(result.meta.academicYear).toBeTruthy();
    expect(result.meta.programme).toBe('Student Health & Wellbeing');
    expect(result.reportMetrics.avgLearningHours).toBeNull();
    expect(analytics.getOutcomeSnapshot).toHaveBeenCalledWith(
      'college-1',
      HIV_COURSE_SLUG,
    );
  });

  it('derives estimated learning hours from course design minutes', async () => {
    courses.findOne.mockResolvedValue({
      id: 'c1',
      slug: HIV_COURSE_SLUG,
      title: 'HIV & Sexual Health Awareness',
      status: 'available',
    });
    analytics.getOutcomeSnapshot.mockResolvedValue({
      course: {
        id: 'c1',
        slug: HIV_COURSE_SLUG,
        title: 'HIV & Sexual Health Awareness',
        estimatedMinutes: 55,
      },
      summary: {
        enrolled: 10,
        startedCount: 8,
        startedPct: 80,
        completedCount: 5,
        completedPct: 50,
        passedCount: 3,
        passedPct: 30,
      },
      funnel: [{ label: 'Enrolled', value: 10, warn: false }],
      byDepartment: [],
      filters: { courses: [] },
    });

    const result = await service.getProgrammeReport(
      'college-1',
      HIV_COURSE_SLUG,
    );
    expect(result.reportMetrics.avgLearningHours).toBe(0.9);
  });

  it('rejects report for coming_soon programmes', async () => {
    courses.findOne.mockResolvedValue({
      id: 'c2',
      slug: 'mental-health',
      title: 'Mental Health',
      status: 'coming_soon',
    });

    await expect(
      service.getProgrammeReport('college-1', 'mental-health'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(analytics.getOutcomeSnapshot).not.toHaveBeenCalled();
  });

  it('throws when programme slug is unknown', async () => {
    courses.findOne.mockResolvedValue(null);
    await expect(
      service.getProgrammeReport('college-1', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
