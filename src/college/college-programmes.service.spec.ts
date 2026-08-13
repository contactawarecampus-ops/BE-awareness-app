import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { College } from '../entities/college.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import {
  buildCollege,
  buildCourse,
  FIXTURE_IDS,
} from '../testing/fixtures';
import { CollegeProgrammesService } from './college-programmes.service';

describe('CollegeProgrammesService', () => {
  let service: CollegeProgrammesService;
  const colleges = createMockRepository<College>();
  const courses = createMockRepository<Course>();
  const settings = createMockRepository<CollegeCourseSetting>();

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeProgrammesService,
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(Course), useValue: courses },
        {
          provide: getRepositoryToken(CollegeCourseSetting),
          useValue: settings,
        },
      ],
    }).compile();
    service = moduleRef.get(CollegeProgrammesService);
  });

  describe('listProgrammes', () => {
    it('returns available programmes with default HIV enabled', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.find.mockResolvedValue([
        buildCourse(),
        buildCourse({
          id: 'course-2',
          slug: 'mental-health-wellbeing',
          title: 'Mental Health',
          status: 'available',
          sortOrder: 2,
        }),
      ]);
      settings.find.mockResolvedValue([]);

      const result = await service.listProgrammes(FIXTURE_IDS.college);

      expect(result.programmes).toEqual([
        expect.objectContaining({
          slug: 'hiv-sexual-health',
          enabled: true,
        }),
        expect.objectContaining({
          slug: 'mental-health-wellbeing',
          enabled: false,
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

  describe('setProgrammeEnabled', () => {
    it('creates a setting row on first toggle', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.findOne.mockResolvedValue(buildCourse());
      settings.findOne.mockResolvedValue(null);
      settings.create.mockImplementation((v) => v);
      settings.save.mockImplementation(async (v) => v);

      const result = await service.setProgrammeEnabled(
        FIXTURE_IDS.college,
        'hiv-sexual-health',
        false,
      );

      expect(settings.create).toHaveBeenCalledWith({
        collegeId: FIXTURE_IDS.college,
        courseId: FIXTURE_IDS.course,
        enabled: false,
      });
      expect(result.enabled).toBe(false);
    });

    it('rejects non-available programmes', async () => {
      colleges.findOne.mockResolvedValue(buildCollege());
      courses.findOne.mockResolvedValue(
        buildCourse({ status: 'coming_soon', slug: 'mental-health-wellbeing' }),
      );

      await expect(
        service.setProgrammeEnabled(
          FIXTURE_IDS.college,
          'mental-health-wellbeing',
          true,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
