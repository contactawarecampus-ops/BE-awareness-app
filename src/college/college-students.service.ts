import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import {
  clampPageSize,
  COLLEGE_STUDENT_STATUSES,
  computeCollegeStudentStatus,
  type CollegeStudentStatus,
} from './college-students.utils';
import { ListCollegeStudentsDto } from './dto/list-college-students.dto';

export type CollegeStudentRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string | null;
  year: string | null;
  modulesDone: number;
  modulesTotal: number;
  status: CollegeStudentStatus;
  certificateCode: string | null;
};

@Injectable()
export class CollegeStudentsService {
  constructor(
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CourseModule)
    private readonly courseModules: Repository<CourseModule>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
    @InjectRepository(Certificate)
    private readonly certificates: Repository<Certificate>,
    @InjectRepository(AssessmentAttempt)
    private readonly attempts: Repository<AssessmentAttempt>,
  ) {}

  async listStudents(collegeId: string, query: ListCollegeStudentsDto) {
    const courseSlug = query.course?.trim() || HIV_COURSE_SLUG;
    const course = await this.courses.findOne({ where: { slug: courseSlug } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const modulesTotal = await this.courseModules.count({
      where: { courseId: course.id },
    });

    const page = Math.max(1, query.page ?? 1);
    const pageSize = clampPageSize(query.pageSize);
    const search = query.search?.trim().toLowerCase() || null;
    const department = query.department?.trim() || null;
    const year = query.year?.trim() || null;
    const statusFilter = query.status ?? null;

    const enrolled = await this.enrollments
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.student', 's')
      .where('e.courseId = :courseId', { courseId: course.id })
      .andWhere('s.collegeId = :collegeId', { collegeId })
      .orderBy('s.updatedAt', 'DESC')
      .addOrderBy('s.lastName', 'ASC')
      .addOrderBy('s.firstName', 'ASC')
      .getMany();

    let students = enrolled.map((row) => row.student);

    if (search) {
      students = students.filter((s) => {
        const name = `${s.firstName} ${s.lastName}`.toLowerCase();
        return name.includes(search) || s.email.toLowerCase().includes(search);
      });
    }
    if (department) {
      students = students.filter((s) => s.department === department);
    }
    if (year) {
      students = students.filter((s) => s.year === year);
    }

    const studentIds = students.map((s) => s.id);
    const progressByStudent = new Map<
      string,
      { modulesDone: number; hasInProgressModule: boolean }
    >();
    const certByStudent = new Map<string, string>();
    const passedIds = new Set<string>();

    if (studentIds.length > 0) {
      const moduleIds = (
        await this.courseModules.find({
          where: { courseId: course.id },
          select: ['id'],
        })
      ).map((m) => m.id);

      const [progressRows, certRows, passRows] = await Promise.all([
        moduleIds.length
          ? this.moduleProgress.find({
              where: {
                studentId: In(studentIds),
                moduleId: In(moduleIds),
              },
              select: ['studentId', 'status'],
            })
          : Promise.resolve([] as ModuleProgress[]),
        this.certificates.find({
          where: { studentId: In(studentIds), courseId: course.id },
          select: ['studentId', 'code'],
        }),
        this.attempts.find({
          where: {
            studentId: In(studentIds),
            courseId: course.id,
            passed: true,
          },
          select: ['studentId'],
        }),
      ]);

      for (const row of progressRows) {
        const current = progressByStudent.get(row.studentId) ?? {
          modulesDone: 0,
          hasInProgressModule: false,
        };
        if (row.status === 'complete') {
          current.modulesDone += 1;
        } else if (row.status === 'in_progress') {
          current.hasInProgressModule = true;
        }
        progressByStudent.set(row.studentId, current);
      }
      for (const cert of certRows) {
        certByStudent.set(cert.studentId, cert.code);
      }
      for (const pass of passRows) {
        passedIds.add(pass.studentId);
      }
    }

    let rows: CollegeStudentRow[] = students.map((s) => {
      const progress = progressByStudent.get(s.id);
      const modulesDone = progress?.modulesDone ?? 0;
      const certified =
        certByStudent.has(s.id) || passedIds.has(s.id);
      const status = computeCollegeStudentStatus({
        modulesDone,
        modulesTotal,
        hasInProgressModule: progress?.hasInProgressModule ?? false,
        certified,
      });

      return {
        id: s.id,
        firstName: s.firstName,
        lastName: s.lastName,
        email: s.email,
        department: s.department,
        year: s.year,
        modulesDone,
        modulesTotal,
        status,
        certificateCode: certByStudent.get(s.id) ?? null,
      };
    });

    if (statusFilter) {
      rows = rows.filter((row) => row.status === statusFilter);
    }

    const total = rows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
    const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const pageRows = rows.slice(start, start + pageSize);

    const [filterCourses, departments, years] = await Promise.all([
      this.courses.find({
        where: { status: 'available' },
        select: ['id', 'slug', 'title'],
        order: { sortOrder: 'ASC' },
      }),
      this.distinctDepartments(collegeId, course.id),
      this.distinctYears(collegeId, course.id),
    ]);

    return {
      students: pageRows,
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
      filters: {
        courses: filterCourses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
        })),
        departments,
        years,
        statuses: COLLEGE_STUDENT_STATUSES,
      },
      applied: {
        course: course.slug,
        courseTitle: course.title,
        search,
        department,
        year,
        status: statusFilter,
      },
    };
  }

  private async distinctDepartments(
    collegeId: string,
    courseId: string,
  ): Promise<string[]> {
    const rows = await this.students
      .createQueryBuilder('s')
      .innerJoin(Enrollment, 'e', 'e.studentId = s.id AND e.courseId = :courseId', {
        courseId,
      })
      .select('DISTINCT s.department', 'department')
      .where('s.collegeId = :collegeId', { collegeId })
      .andWhere('s.department IS NOT NULL')
      .orderBy('s.department', 'ASC')
      .getRawMany<{ department: string }>();

    return rows.map((r) => r.department).filter(Boolean);
  }

  private async distinctYears(
    collegeId: string,
    courseId: string,
  ): Promise<string[]> {
    const rows = await this.students
      .createQueryBuilder('s')
      .innerJoin(Enrollment, 'e', 'e.studentId = s.id AND e.courseId = :courseId', {
        courseId,
      })
      .select('DISTINCT s.year', 'year')
      .where('s.collegeId = :collegeId', { collegeId })
      .andWhere('s.year IS NOT NULL')
      .orderBy('s.year', 'ASC')
      .getRawMany<{ year: string }>();

    return rows.map((r) => r.year).filter(Boolean);
  }
}
