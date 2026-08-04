import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { College } from '../entities/college.entity';
import { Course, type CourseStatus } from '../entities/course.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeCacheService } from './college-cache.service';
import {
  academicYearLabel,
  buildReportId,
  DEFAULT_PROGRAMME_LABEL,
} from './report-id';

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
    @InjectRepository(StudentInvitation)
    private readonly invitations: Repository<StudentInvitation>,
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

    const [snapshot, college, invited] = await Promise.all([
      this.analytics.getOutcomeSnapshot(collegeId, courseSlug),
      this.colleges.findOne({
        where: { id: collegeId },
        select: ['id', 'name', 'emailDomain'],
      }),
      this.invitations.count({ where: { collegeId } }),
    ]);

    const certificatesIssued = snapshot.summary.passedCount;
    const departmentsParticipated = snapshot.byDepartment.length;
    const largestDropOff = deriveLargestDropOff(snapshot.funnel);
    const generatedAt = new Date().toISOString();
    /** Designed programme length — not a live timer (content estimate). */
    const avgLearningHours =
      snapshot.course.estimatedMinutes != null &&
      snapshot.course.estimatedMinutes > 0
        ? Math.round((snapshot.course.estimatedMinutes / 60) * 10) / 10
        : null;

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
      reportMetrics: {
        certificatesIssued,
        departmentsParticipated,
        avgLearningHours,
        avgScore: null,
        // Omit invented pass-rate until attempt analytics are wired.
        assessmentAttempted: 0,
        assessmentPassed: 0,
        assessmentPassRate: 0,
        largestDropOff,
      },
      meta: {
        reportId: buildReportId(collegeId, courseSlug, generatedAt),
        generatedAt,
        academicYear: academicYearLabel(generatedAt),
        programme: DEFAULT_PROGRAMME_LABEL,
        collegeName: college?.name ?? 'Your college',
      },
    };
  }
}

function deriveLargestDropOff(
  funnel: Array<{ label: string; value: number; warn?: boolean }>,
): { fromLabel: string; toLabel: string; drop: number } | null {
  const warned = funnel.findIndex((s) => s.warn);
  if (warned > 0) {
    return {
      fromLabel: funnel[warned - 1].label,
      toLabel: funnel[warned].label,
      drop: Math.max(0, funnel[warned - 1].value - funnel[warned].value),
    };
  }

  let worstDrop = 0;
  let worstIndex = -1;
  for (let i = 1; i < funnel.length; i++) {
    const drop = funnel[i - 1].value - funnel[i].value;
    if (drop > worstDrop) {
      worstDrop = drop;
      worstIndex = i;
    }
  }
  if (worstIndex < 0 || worstDrop <= 0) return null;
  return {
    fromLabel: funnel[worstIndex - 1].label,
    toLabel: funnel[worstIndex].label,
    drop: worstDrop,
  };
}

