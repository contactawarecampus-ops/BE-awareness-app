import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { College } from '../entities/college.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeCacheService } from './college-cache.service';
import { CollegeStudentsService } from './college-students.service';
import { CollegeAnalyticsQueryDto } from './dto/college-analytics-query.dto';

const PREVIEW_LIMIT = 5;

@Injectable()
export class CollegeDashboardService {
  constructor(
    private readonly analytics: CollegeAnalyticsService,
    private readonly collegeStudents: CollegeStudentsService,
    private readonly cache: CollegeCacheService,
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(StudentInvitation)
    private readonly invitations: Repository<StudentInvitation>,
  ) {}

  async getDashboard(collegeId: string, query: CollegeAnalyticsQueryDto) {
    const courseSlug = query.course?.trim() || HIV_COURSE_SLUG;
    return this.cache.getOrSetDashboard(collegeId, courseSlug, () =>
      this.loadDashboard(collegeId, query.course),
    );
  }

  private async loadDashboard(collegeId: string, course?: string) {
    const [snapshot, preview, invited, college] = await Promise.all([
      this.analytics.getOutcomeSnapshot(collegeId, course),
      this.collegeStudents.listStudents(collegeId, {
        page: 1,
        pageSize: 10,
        course,
      }),
      this.invitations.count({ where: { collegeId } }),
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
      invited,
      summary: snapshot.summary,
      funnel: snapshot.funnel,
      byDepartment: snapshot.byDepartment,
      studentsPreview: preview.students.slice(0, PREVIEW_LIMIT),
      filters: snapshot.filters,
    };
  }
}
