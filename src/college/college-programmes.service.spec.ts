import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { College } from '../entities/college.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { buildCollege, buildCourse, FIXTURE_IDS } from '../testing/fixtures';
import { CollegeProgrammesService } from './college-programmes.service';

describe('CollegeProgrammesService', () => {
  let service: CollegeProgrammesService;
  const colleges = createMockRepository<College>();
  const courses = createMockRepository<Course>();
  const settings = createMockRepository<CollegeCourseSetting>();
  const enrollments = createMockRepository<Enrollment>();

  beforeEach(async () => {
    jest.clearAllMocks();
    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    enrollments.createQueryBuilder.mockReturnValue(qb);

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeProgrammesService,
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(Course), useValue: courses },
        {
          provide: getRepositoryToken(CollegeCourseSetting),
          useValue: settings,
        },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
      ],
    }).compile();
    service = moduleRef.get(CollegeProgrammesService);
  });

  describe('listProgrammes', () => {
    it('returns the full catalogue with live programmes configurable', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.find.mockResolvedValue([
        buildCourse(),
        buildCourse({
          id: 'course-2',
          slug: 'mental-health-wellbeing',
          title: 'Mental Health',
          status: 'coming_soon',
          sortOrder: 2,
        }),
      ]);
      settings.find.mockResolvedValue([]);

      const result = await service.listProgrammes(FIXTURE_IDS.college);

      expect(result.programmes).toEqual([
        expect.objectContaining({
          slug: 'hiv-sexual-health',
          visible: true,
          locked: false,
          configurable: true,
          enrolledStudentCount: 0,
        }),
        expect.objectContaining({
          slug: 'mental-health-wellbeing',
          status: 'coming_soon',
          visible: false,
          locked: true,
          configurable: false,
        }),
      ]);
    });

    it('throws when college is missing', async () => {
      colleges.findOne.mockResolvedValue(null);
      await expect(service.listProgrammes('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('updateProgramme', () => {
    it('creates a setting row on first toggle', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.findOne.mockResolvedValue(buildCourse());
      settings.findOne.mockResolvedValue(null);
      settings.create.mockImplementation((v) => v);
      settings.save.mockImplementation(async (v) => v);

      const result = await service.updateProgramme(
        FIXTURE_IDS.college,
        'hiv-sexual-health',
        { visible: false },
      );

      expect(settings.create).toHaveBeenCalledWith({
        collegeId: FIXTURE_IDS.college,
        courseId: FIXTURE_IDS.course,
        visible: false,
        locked: false,
      });
      expect(result.visible).toBe(false);
      expect(result.locked).toBe(false);
    });

    it('requires confirm when locking with enrolled students', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.findOne.mockResolvedValue(buildCourse());
      settings.findOne.mockResolvedValue({
        collegeId: FIXTURE_IDS.college,
        courseId: FIXTURE_IDS.course,
        visible: true,
        locked: false,
      });
      const qb = enrollments.createQueryBuilder();
      qb.getCount.mockResolvedValue(3);

      await expect(
        service.updateProgramme(FIXTURE_IDS.college, 'hiv-sexual-health', {
          locked: true,
        }),
      ).rejects.toBeInstanceOf(HttpException);

      await expect(
        service.updateProgramme(FIXTURE_IDS.college, 'hiv-sexual-health', {
          locked: true,
        }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ENROLLED_STUDENTS_WILL_BE_BLOCKED',
          enrolledStudentCount: 3,
        }),
      });
    });

    it('locks after confirmBlockEnrolled', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.findOne.mockResolvedValue(buildCourse());
      const setting = {
        collegeId: FIXTURE_IDS.college,
        courseId: FIXTURE_IDS.course,
        visible: true,
        locked: false,
      } as CollegeCourseSetting;
      settings.findOne.mockResolvedValue(setting);
      settings.save.mockImplementation(async (v) => v);
      const qb = enrollments.createQueryBuilder();
      qb.getCount.mockResolvedValue(2);

      const result = await service.updateProgramme(
        FIXTURE_IDS.college,
        'hiv-sexual-health',
        { locked: true, confirmBlockEnrolled: true },
      );

      expect(result.locked).toBe(true);
      expect(result.enrolledStudentCount).toBe(2);
    });

    it('rejects non-available programmes', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.findOne.mockResolvedValue(
        buildCourse({ status: 'coming_soon', slug: 'mental-health-wellbeing' }),
      );

      await expect(
        service.updateProgramme(
          FIXTURE_IDS.college,
          'mental-health-wellbeing',
          {
            visible: true,
          },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
