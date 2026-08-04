import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { buildReportId } from '../college/report-id';
import { College } from '../entities/college.entity';
import { Course } from '../entities/course.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { PublicOutcomeReportsController } from './public-outcome-reports.controller';

describe('PublicOutcomeReportsController', () => {
  let controller: PublicOutcomeReportsController;
  const colleges = createMockRepository<College>();
  const courses = createMockRepository<Course>();

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [PublicOutcomeReportsController],
      providers: [
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(Course), useValue: courses },
      ],
    }).compile();
    controller = moduleRef.get(PublicOutcomeReportsController);
  });

  it('verifies an authentic report id for college + course', async () => {
    const collegeId = 'college-1';
    const year = 2026;
    const reportId = buildReportId(
      collegeId,
      HIV_COURSE_SLUG,
      `${year}-07-01T00:00:00.000Z`,
    );
    courses.findOne.mockResolvedValue({
      id: 'c1',
      slug: HIV_COURSE_SLUG,
      title: 'HIV & Sexual Health Awareness',
      status: 'available',
    });
    colleges.find.mockResolvedValue([{ id: collegeId, name: 'Demo College' }]);

    const result = await controller.verify(reportId, HIV_COURSE_SLUG);
    expect(result.valid).toBe(true);
    expect(result.reportId).toBe(reportId);
    expect(result.collegeName).toBe('Demo College');
    expect(result.courseTitle).toBe('HIV & Sexual Health Awareness');
    expect(result.disclaimer).toContain('point-in-time');
  });

  it('rejects unknown report ids', async () => {
    courses.findOne.mockResolvedValue({
      id: 'c1',
      slug: HIV_COURSE_SLUG,
      title: 'HIV',
      status: 'available',
    });
    colleges.find.mockResolvedValue([{ id: 'college-1', name: 'Demo' }]);

    await expect(
      controller.verify('AC-2026-9999', HIV_COURSE_SLUG),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
