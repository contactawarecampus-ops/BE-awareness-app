import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { College } from '../entities/college.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { resolveCourseEnabled } from './college-course-enablement';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    typeof (error as QueryFailedError & { code?: string }).code === 'string' &&
    (error as QueryFailedError & { code?: string }).code === '23505'
  );
}

@Injectable()
export class CollegeProgrammesService {
  constructor(
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CollegeCourseSetting)
    private readonly settings: Repository<CollegeCourseSetting>,
  ) {}

  /**
   * Toggle list: globally available courses only, with resolved enabled flag.
   */
  async listProgrammes(collegeId: string) {
    const college = await this.colleges.findOne({ where: { id: collegeId } });
    if (!college) {
      throw new NotFoundException('College not found');
    }

    const [available, rows] = await Promise.all([
      this.courses.find({
        where: { status: 'available' },
        order: { sortOrder: 'ASC' },
      }),
      this.settings.find({ where: { collegeId } }),
    ]);

    const byCourseId = new Map(rows.map((r) => [r.courseId, r]));

    return {
      college: { id: college.id, name: college.name },
      programmes: available.map((course) => {
        const setting = byCourseId.get(course.id);
        return {
          id: course.id,
          slug: course.slug,
          title: course.title,
          status: course.status,
          enabled: resolveCourseEnabled(course.slug, setting),
          estimatedMinutes: course.estimatedMinutes,
          lessonCount: course.plannedLessonCount,
        };
      }),
    };
  }

  async setProgrammeEnabled(
    collegeId: string,
    courseSlug: string,
    enabled: boolean,
  ) {
    const college = await this.colleges.findOne({ where: { id: collegeId } });
    if (!college) {
      throw new NotFoundException('College not found');
    }

    const course = await this.courses.findOne({
      where: { slug: courseSlug },
    });
    if (!course) {
      throw new NotFoundException('Programme not found');
    }
    if (course.status !== 'available') {
      throw new BadRequestException(
        'Only live (available) programmes can be enabled or disabled for students',
      );
    }

    let setting = await this.settings.findOne({
      where: { collegeId, courseId: course.id },
    });

    if (!setting) {
      setting = this.settings.create({
        collegeId,
        courseId: course.id,
        enabled,
      });
      try {
        await this.settings.save(setting);
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
        // Concurrent first toggle — reload and update.
        setting = await this.settings.findOneOrFail({
          where: { collegeId, courseId: course.id },
        });
        setting.enabled = enabled;
        await this.settings.save(setting);
      }
    } else {
      setting.enabled = enabled;
      await this.settings.save(setting);
    }

    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      status: course.status,
      enabled: setting.enabled,
      estimatedMinutes: course.estimatedMinutes,
      lessonCount: course.plannedLessonCount,
    };
  }
}
