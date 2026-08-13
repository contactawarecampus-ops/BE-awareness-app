import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { Student } from '../entities/student.entity';
import { resolveCourseLocked } from './college-course-enablement';

@Injectable()
export class CollegeCourseAccessService {
  constructor(
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CollegeCourseSetting)
    private readonly settings: Repository<CollegeCourseSetting>,
  ) {}

  /**
   * Blocks lesson/dashboard/quiz/assessment learning when the college locked
   * the programme (including already-enrolled students).
   */
  async assertLearningAllowed(
    studentId: string,
    courseId: string,
  ): Promise<void> {
    const student = await this.students.findOne({
      where: { id: studentId },
      select: ['id', 'collegeId'],
    });
    if (!student?.collegeId) {
      return;
    }

    const course = await this.courses.findOne({
      where: { id: courseId },
      select: ['id', 'slug'],
    });
    if (!course) {
      return;
    }

    const setting = await this.settings.findOne({
      where: { collegeId: student.collegeId, courseId },
    });

    if (resolveCourseLocked(course.slug, setting)) {
      throw new ForbiddenException(
        'This programme is locked by your college. You cannot continue right now.',
      );
    }
  }
}
