import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeCacheService } from './college-cache.service';
import {
  collegeStudentStatusSql,
  type RosterRawRow,
} from './college-students-sql';
import {
  clampPageSize,
  COLLEGE_STUDENT_STATUSES,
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
    private readonly cache: CollegeCacheService,
  ) {}

  async listStudents(collegeId: string, query: ListCollegeStudentsDto) {
    const courseSlug = query.course?.trim() || HIV_COURSE_SLUG;
    const page = Math.max(1, query.page ?? 1);
    const pageSize = clampPageSize(query.pageSize);
    const search = query.search?.trim().toLowerCase() || null;
    const department = query.department?.trim() || null;
    const year = query.year?.trim() || null;
    const statusFilter = query.status ?? null;

    const queryHash = this.cache.hashStudentsQuery({
      course: courseSlug,
      page,
      pageSize,
      search,
      department,
      year,
      status: statusFilter,
    });

    return this.cache.getOrSetStudents(collegeId, queryHash, () =>
      this.loadStudentsPage(collegeId, {
        courseSlug,
        page,
        pageSize,
        search,
        department,
        year,
        statusFilter,
      }),
    );
  }

  private async loadStudentsPage(
    collegeId: string,
    opts: {
      courseSlug: string;
      page: number;
      pageSize: number;
      search: string | null;
      department: string | null;
      year: string | null;
      statusFilter: CollegeStudentStatus | null;
    },
  ) {
    const course = await this.courses.findOne({
      where: { slug: opts.courseSlug },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const modulesTotal = await this.courseModules.count({
      where: { courseId: course.id },
    });

    const moduleIds = (
      await this.courseModules.find({
        where: { courseId: course.id },
        select: ['id'],
      })
    ).map((m) => m.id);

    const statusSql = collegeStudentStatusSql(':modulesTotal');

    const applyFilters = (qb: SelectQueryBuilder<Enrollment>) => {
      qb.where('e.courseId = :courseId', { courseId: course.id }).andWhere(
        's.collegeId = :collegeId',
        { collegeId },
      );

      if (opts.search) {
        qb.andWhere(
          `(LOWER(s.firstName || ' ' || s.lastName) LIKE :search
            OR LOWER(s.email) LIKE :search)`,
          { search: `%${opts.search}%` },
        );
      }
      if (opts.department) {
        qb.andWhere('s.department = :department', {
          department: opts.department,
        });
      }
      if (opts.year) {
        qb.andWhere('s.year = :year', { year: opts.year });
      }
      if (opts.statusFilter) {
        qb.andWhere(`${statusSql} = :statusFilter`, {
          statusFilter: opts.statusFilter,
          modulesTotal,
        });
      }
      return qb;
    };

    const joinRoster = (qb: SelectQueryBuilder<Enrollment>) => {
      qb.innerJoin('e.student', 's')
        .leftJoin(
          Certificate,
          'cert',
          'cert.studentId = s.id AND cert.courseId = :courseId',
          { courseId: course.id },
        )
        .leftJoin(
          AssessmentAttempt,
          'pass',
          'pass.studentId = s.id AND pass.courseId = :courseId AND pass.passed = true',
          { courseId: course.id },
        );

      if (moduleIds.length > 0) {
        qb.leftJoin(
          `(SELECT mp."studentId" AS "studentId",
              COUNT(*) FILTER (WHERE mp.status = 'complete')::int AS modules_done,
              BOOL_OR(mp.status = 'in_progress') AS has_in_progress
            FROM module_progress mp
            WHERE mp."moduleId" IN (:...moduleIds)
            GROUP BY mp."studentId")`,
          'prog',
          'prog."studentId" = s.id',
        );
        qb.setParameter('moduleIds', moduleIds);
      } else {
        qb.leftJoin(
          `(SELECT NULL::uuid AS "studentId", 0::int AS modules_done, false AS has_in_progress WHERE false)`,
          'prog',
          'prog."studentId" = s.id',
        );
      }

      qb.setParameter('modulesTotal', modulesTotal);
      return qb;
    };

    const countQb = applyFilters(
      joinRoster(this.enrollments.createQueryBuilder('e')),
    );
    const totalRaw = await countQb
      .select('COUNT(DISTINCT s.id)', 'cnt')
      .getRawOne<{ cnt: string }>();
    const total = Number(totalRaw?.cnt ?? 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / opts.pageSize);
    const safePage = totalPages === 0 ? 1 : Math.min(opts.page, totalPages);
    const offset = (safePage - 1) * opts.pageSize;

    let pageRows: CollegeStudentRow[] = [];
    if (total > 0) {
      const listQb = applyFilters(
        joinRoster(this.enrollments.createQueryBuilder('e')),
      );
      const rawRows = await listQb
        .select('s.id', 'id')
        .addSelect('s.firstName', 'firstName')
        .addSelect('s.lastName', 'lastName')
        .addSelect('s.email', 'email')
        .addSelect('s.department', 'department')
        .addSelect('s.year', 'year')
        .addSelect('COALESCE(prog.modules_done, 0)', 'modulesDone')
        .addSelect(statusSql, 'status')
        .addSelect('cert.code', 'certificateCode')
        .orderBy('s.updatedAt', 'DESC')
        .addOrderBy('s.lastName', 'ASC')
        .addOrderBy('s.firstName', 'ASC')
        .offset(offset)
        .limit(opts.pageSize)
        .getRawMany<RosterRawRow>();

      pageRows = rawRows.map((row) => ({
        id: row.id,
        firstName: row.firstName,
        lastName: row.lastName,
        email: row.email,
        department: row.department,
        year: row.year,
        modulesDone: Number(row.modulesDone) || 0,
        modulesTotal,
        status: row.status,
        certificateCode: row.certificateCode ?? null,
      }));
    }

    const filterMeta = await this.cache.getOrSetFilters(
      collegeId,
      course.id,
      async () => {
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
          courses: filterCourses.map((c) => ({
            id: c.id,
            slug: c.slug,
            title: c.title,
          })),
          departments,
          years,
          statuses: COLLEGE_STUDENT_STATUSES,
        };
      },
    );

    return {
      students: pageRows,
      pagination: {
        page: safePage,
        pageSize: opts.pageSize,
        total,
        totalPages,
      },
      filters: filterMeta,
      applied: {
        course: course.slug,
        courseTitle: course.title,
        search: opts.search,
        department: opts.department,
        year: opts.year,
        status: opts.statusFilter,
      },
    };
  }

  private async distinctDepartments(
    collegeId: string,
    courseId: string,
  ): Promise<string[]> {
    const rows = await this.students
      .createQueryBuilder('s')
      .innerJoin(
        Enrollment,
        'e',
        'e.studentId = s.id AND e.courseId = :courseId',
        {
          courseId,
        },
      )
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
      .innerJoin(
        Enrollment,
        'e',
        'e.studentId = s.id AND e.courseId = :courseId',
        {
          courseId,
        },
      )
      .select('DISTINCT s.year', 'year')
      .where('s.collegeId = :collegeId', { collegeId })
      .andWhere('s.year IS NOT NULL')
      .orderBy('s.year', 'ASC')
      .getRawMany<{ year: string }>();

    return rows.map((r) => r.year).filter(Boolean);
  }
}
