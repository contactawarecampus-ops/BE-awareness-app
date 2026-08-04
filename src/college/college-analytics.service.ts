import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeCacheService } from './college-cache.service';
import {
  buildDepartmentCompletionRows,
  markLargestFunnelDrop,
  pctOfWhole,
  type AnalyticsDepartmentRow,
  type AnalyticsFunnelStep,
} from './college-analytics.utils';
import { CollegeAnalyticsQueryDto } from './dto/college-analytics-query.dto';

export type CollegeOutcomeSummary = {
  enrolled: number;
  startedCount: number;
  startedPct: number;
  completedCount: number;
  completedPct: number;
  passedCount: number;
  passedPct: number;
};

export type CollegeOutcomeSnapshot = {
  course: {
    id: string;
    slug: string;
    title: string;
    estimatedMinutes: number | null;
  };
  summary: CollegeOutcomeSummary;
  funnel: AnalyticsFunnelStep[];
  byDepartment: AnalyticsDepartmentRow[];
  filters: {
    courses: Array<{ id: string; slug: string; title: string }>;
  };
};

@Injectable()
export class CollegeAnalyticsService {
  constructor(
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
    private readonly cache: CollegeCacheService,
  ) {}

  async getAnalytics(collegeId: string, query: CollegeAnalyticsQueryDto) {
    const snapshot = await this.getOutcomeSnapshot(collegeId, query.course);
    return {
      course: snapshot.course,
      enrolled: snapshot.summary.enrolled,
      summary: snapshot.summary,
      funnel: snapshot.funnel,
      byDepartment: snapshot.byDepartment,
      filters: snapshot.filters,
    };
  }

  /**
   * Single pass over enrolments + progress for analytics, overview, and reports.
   * Cached briefly so concurrent console pages share one compute.
   */
  async getOutcomeSnapshot(
    collegeId: string,
    courseSlugRaw?: string,
  ): Promise<CollegeOutcomeSnapshot> {
    const courseSlug = courseSlugRaw?.trim() || HIV_COURSE_SLUG;
    return this.cache.getOrSetOutcome(collegeId, courseSlug, () =>
      this.computeOutcomeSnapshot(collegeId, courseSlug),
    );
  }

  private async computeOutcomeSnapshot(
    collegeId: string,
    courseSlug: string,
  ): Promise<CollegeOutcomeSnapshot> {
    const course = await this.courses.findOne({ where: { slug: courseSlug } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const [modules, enrolled, filterCourses] = await Promise.all([
      this.courseModules.find({
        where: { courseId: course.id },
        order: { number: 'ASC' },
        select: ['id', 'number', 'title'],
      }),
      this.enrollments
        .createQueryBuilder('e')
        .innerJoinAndSelect('e.student', 's')
        .where('e.courseId = :courseId', { courseId: course.id })
        .andWhere('s.collegeId = :collegeId', { collegeId })
        .getMany(),
      this.courses.find({
        where: { status: 'available' },
        select: ['id', 'slug', 'title'],
        order: { sortOrder: 'ASC' },
      }),
    ]);

    const students = enrolled.map((row) => row.student);
    const studentIds = students.map((s) => s.id);
    const enrolledCount = students.length;
    const modulesTotal = modules.length;

    const completedModuleIdsByStudent = new Map<string, Set<string>>();
    const startedIds = new Set<string>();
    const certifiedIds = new Set<string>();

    if (studentIds.length > 0 && modulesTotal > 0) {
      const moduleIds = modules.map((m) => m.id);
      const [progressRows, certRows, passRows] = await Promise.all([
        this.moduleProgress.find({
          where: {
            studentId: In(studentIds),
            moduleId: In(moduleIds),
          },
          select: ['studentId', 'moduleId', 'status'],
        }),
        this.certificates.find({
          where: { studentId: In(studentIds), courseId: course.id },
          select: ['studentId'],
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
        if (row.status === 'complete') {
          const set =
            completedModuleIdsByStudent.get(row.studentId) ?? new Set<string>();
          set.add(row.moduleId);
          completedModuleIdsByStudent.set(row.studentId, set);
          startedIds.add(row.studentId);
        } else if (row.status === 'in_progress') {
          startedIds.add(row.studentId);
        }
      }
      for (const cert of certRows) {
        certifiedIds.add(cert.studentId);
        startedIds.add(cert.studentId);
      }
      for (const pass of passRows) {
        certifiedIds.add(pass.studentId);
        startedIds.add(pass.studentId);
      }
    }

    const funnelRaw: Array<{ label: string; value: number }> = [
      { label: 'Enrolled', value: enrolledCount },
    ];
    for (const mod of modules) {
      let count = 0;
      for (const studentId of studentIds) {
        if (completedModuleIdsByStudent.get(studentId)?.has(mod.id)) {
          count += 1;
        }
      }
      funnelRaw.push({ label: `Module ${mod.number}`, value: count });
    }
    funnelRaw.push({ label: 'Certified', value: certifiedIds.size });

    let completedCount = 0;
    const deptMap = new Map<string, { enrolled: number; completed: number }>();
    for (const student of students) {
      const doneModules =
        completedModuleIdsByStudent.get(student.id)?.size ?? 0;
      const finishedCourse =
        certifiedIds.has(student.id) ||
        (modulesTotal > 0 && doneModules >= modulesTotal);
      if (finishedCourse) {
        completedCount += 1;
        startedIds.add(student.id);
      }

      const name = student.department?.trim() || 'Unspecified';
      const current = deptMap.get(name) ?? { enrolled: 0, completed: 0 };
      current.enrolled += 1;
      if (finishedCourse) current.completed += 1;
      deptMap.set(name, current);
    }

    const startedCount = startedIds.size;
    const passedCount = certifiedIds.size;

    return {
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        estimatedMinutes: course.estimatedMinutes ?? null,
      },
      summary: {
        enrolled: enrolledCount,
        startedCount,
        startedPct: pctOfWhole(startedCount, enrolledCount),
        completedCount,
        completedPct: pctOfWhole(completedCount, enrolledCount),
        passedCount,
        passedPct: pctOfWhole(passedCount, enrolledCount),
      },
      funnel: markLargestFunnelDrop(funnelRaw),
      byDepartment: buildDepartmentCompletionRows(
        [...deptMap.entries()].map(([name, stats]) => ({
          name,
          enrolled: stats.enrolled,
          completed: stats.completed,
        })),
      ),
      filters: {
        courses: filterCourses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
        })),
      },
    };
  }
}
