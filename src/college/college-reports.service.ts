import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { College } from '../entities/college.entity';
import { Course, type CourseStatus } from '../entities/course.entity';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeCacheService } from './college-cache.service';

export type CollegeProgrammeReportRow = {
  id: string;
  slug: string;
  title: string;
  status: CourseStatus;
  reportReady: boolean;
};

@Injectable()
export class CollegeReportsService {
  constructor(
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    private readonly analytics: CollegeAnalyticsService,
    private readonly cache: CollegeCacheService,
  ) {}

  async listProgrammes(collegeId: string) {
    return this.cache.getOrSetReportsIndex(collegeId, () =>
      this.loadProgrammesIndex(collegeId),
    );
  }

  async getProgrammeReport(collegeId: string, courseSlugRaw: string) {
    const courseSlug = courseSlugRaw?.trim();
    if (!courseSlug) {
      throw new NotFoundException('Programme not found');
    }

    return this.cache.getOrSetReportDetail(collegeId, courseSlug, () =>
      this.loadProgrammeReport(collegeId, courseSlug),
    );
  }

  private async loadProgrammesIndex(collegeId: string) {
    const [courses, college] = await Promise.all([
      this.courses.find({
        select: ['id', 'slug', 'title', 'status', 'sortOrder'],
        order: { sortOrder: 'ASC', title: 'ASC' },
      }),
      this.colleges.findOne({
        where: { id: collegeId },
        select: ['id', 'name'],
      }),
    ]);

    const programmes: CollegeProgrammeReportRow[] = courses.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      status: c.status,
      reportReady: c.status === 'available',
    }));

    return {
      college: college
        ? { id: college.id, name: college.name }
        : { id: collegeId, name: 'Your college' },
      programmes,
    };
  }

  private async loadProgrammeReport(collegeId: string, courseSlug: string) {
    const course = await this.courses.findOne({
      where: { slug: courseSlug },
      select: ['id', 'slug', 'title', 'status'],
    });
    if (!course) {
      throw new NotFoundException('Programme not found');
    }
    if (course.status !== 'available') {
      throw new BadRequestException(
        'Report is not available until this programme is live',
      );
    }

    const [snapshot, college] = await Promise.all([
      this.analytics.getOutcomeSnapshot(collegeId, courseSlug),
      this.colleges.findOne({
        where: { id: collegeId },
        select: ['id', 'name', 'emailDomain'],
      }),
    ]);

    return {
      college: college
        ? {
            id: college.id,
            name: college.name,
            emailDomain: college.emailDomain,
          }
        : { id: collegeId, name: 'Your college', emailDomain: '' },
      course: snapshot.course,
      summary: snapshot.summary,
      funnel: snapshot.funnel,
      byDepartment: snapshot.byDepartment,
    };
  }
}
