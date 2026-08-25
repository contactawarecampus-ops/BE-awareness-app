import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { College } from '../entities/college.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { Enrollment } from '../entities/enrollment.entity';
import {
  resolveCourseLocked,
  resolveCourseVisible,
} from './college-course-enablement';
import { UpdateCollegeProgrammeDto } from './dto/update-college-programme.dto';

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
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
  ) {}

  /**
   * Lists every catalogue programme for college admins.
   * Visible/Locked only apply once a programme is globally available.
   * Reports stay independent of these controls.
   */
  async listProgrammes(collegeId: string) {
    const college = await this.colleges.findOne({ where: { id: collegeId } });
    if (!college) {
      throw new NotFoundException('College not found');
    }

    const [catalogue, rows] = await Promise.all([
      this.courses.find({
        order: { sortOrder: 'ASC' },
      }),
      this.settings.find({ where: { collegeId } }),
    ]);

    const byCourseId = new Map(rows.map((r) => [r.courseId, r]));
    const enrolledCounts = await this.countEnrolledByCourse(
      collegeId,
      catalogue.map((c) => c.id),
    );

    return {
      college: { id: college.id, name: college.name },
      programmes: catalogue.map((course) => {
        const setting = byCourseId.get(course.id);
        return this.toProgrammeDto(
          course,
          setting,
          enrolledCounts.get(course.id) ?? 0,
        );
      }),
    };
  }

  async updateProgramme(
    collegeId: string,
    courseSlug: string,
    dto: UpdateCollegeProgrammeDto,
  ) {
    if (dto.visible === undefined && dto.locked === undefined) {
      throw new BadRequestException(
        'Provide visible and/or locked to update the programme',
      );
    }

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
        'Only live (available) programmes can be updated for students',
      );
    }

    let setting = await this.settings.findOne({
      where: { collegeId, courseId: course.id },
    });

    const nextVisible =
      dto.visible ??
      (setting
        ? setting.visible
        : resolveCourseVisible(course.slug, undefined));
    const nextLocked =
      dto.locked ??
      (setting ? setting.locked : resolveCourseLocked(course.slug, undefined));

    const enrolledStudentCount = await this.countEnrolledForCourse(
      collegeId,
      course.id,
    );

    const lockingNow = nextLocked && !(setting?.locked ?? false);
    if (
      lockingNow &&
      enrolledStudentCount > 0 &&
      dto.confirmBlockEnrolled !== true
    ) {
      throw new HttpException(
        {
          statusCode: HttpStatus.CONFLICT,
          code: 'ENROLLED_STUDENTS_WILL_BE_BLOCKED',
          message:
            enrolledStudentCount === 1
              ? '1 student has already started this programme. Locking will block them from continuing.'
              : `${enrolledStudentCount} students have already started this programme. Locking will block them from continuing.`,
          enrolledStudentCount,
        },
        HttpStatus.CONFLICT,
      );
    }

    if (!setting) {
      setting = this.settings.create({
        collegeId,
        courseId: course.id,
        visible: nextVisible,
        locked: nextLocked,
      });
      try {
        await this.settings.save(setting);
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
        setting = await this.settings.findOneOrFail({
          where: { collegeId, courseId: course.id },
        });
        setting.visible = nextVisible;
        setting.locked = nextLocked;
        await this.settings.save(setting);
      }
    } else {
      setting.visible = nextVisible;
      setting.locked = nextLocked;
      await this.settings.save(setting);
    }

    return this.toProgrammeDto(course, setting, enrolledStudentCount);
  }

  private toProgrammeDto(
    course: Course,
    setting: CollegeCourseSetting | undefined,
    enrolledStudentCount: number,
  ) {
    const live = course.status === 'available';
    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      status: course.status,
      /** College can change Visible/Locked only for live programmes. */
      configurable: live,
      visible: live ? resolveCourseVisible(course.slug, setting) : false,
      locked: live ? resolveCourseLocked(course.slug, setting) : true,
      enrolledStudentCount,
      estimatedMinutes: course.estimatedMinutes,
      lessonCount: course.plannedLessonCount,
    };
  }

  private async countEnrolledForCourse(
    collegeId: string,
    courseId: string,
  ): Promise<number> {
    return this.enrollments
      .createQueryBuilder('e')
      .innerJoin('e.student', 's')
      .where('e.courseId = :courseId', { courseId })
      .andWhere('s.collegeId = :collegeId', { collegeId })
      .getCount();
  }

  private async countEnrolledByCourse(
    collegeId: string,
    courseIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (courseIds.length === 0) return map;

    const rows = await this.enrollments
      .createQueryBuilder('e')
      .innerJoin('e.student', 's')
      .select('e.courseId', 'courseId')
      .addSelect('COUNT(*)', 'count')
      .where('e.courseId IN (:...courseIds)', { courseIds })
      .andWhere('s.collegeId = :collegeId', { collegeId })
      .groupBy('e.courseId')
      .getRawMany<{ courseId: string; count: string }>();

    for (const row of rows) {
      map.set(row.courseId, Number(row.count) || 0);
    }
    return map;
  }
}
