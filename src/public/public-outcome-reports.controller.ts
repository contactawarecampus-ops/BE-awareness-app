import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  academicYearLabel,
  buildReportId,
  parseReportId,
} from '../college/report-id';
import { College } from '../entities/college.entity';
import { Course } from '../entities/course.entity';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

@ApiTags('public')
@Controller('public/outcome-reports')
export class PublicOutcomeReportsController {
  constructor(
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
  ) {}

  /**
   * Public authenticity check for an outcome report ID.
   * Confirms institution + programme identity only — no live metrics
   * (avoids mismatch with point-in-time PDF exports).
   */
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':reportId/:courseSlug')
  @ApiOperation({
    summary: 'Verify an outcome report ID (public)',
    description:
      'Confirms institution + programme only — does not republish live metrics.',
  })
  @ApiParam({ name: 'reportId', description: 'AwareCampus report ID' })
  @ApiParam({ name: 'courseSlug', description: 'Programme slug' })
  async verify(
    @Param('reportId') reportIdParam: string,
    @Param('courseSlug') courseSlugParam: string,
  ) {
    const reportId = reportIdParam.trim().toUpperCase();
    const courseSlug = courseSlugParam.trim().toLowerCase();
    const parsed = parseReportId(reportId);
    if (!parsed || !SLUG_PATTERN.test(courseSlug)) {
      throw new NotFoundException('Report not found');
    }

    const course = await this.courses.findOne({
      where: { slug: courseSlug },
      select: ['id', 'slug', 'title', 'status'],
    });
    if (!course || course.status !== 'available') {
      throw new NotFoundException('Report not found');
    }

    const colleges = await this.colleges.find({
      select: ['id', 'name'],
      take: 5000,
    });

    // Report ID embeds calendar year of generation; probe mid-year ISO.
    const probeIso = `${parsed.year}-07-01T00:00:00.000Z`;
    const match = colleges.find(
      (c) => buildReportId(c.id, courseSlug, probeIso) === reportId,
    );
    if (!match) {
      throw new NotFoundException('Report not found');
    }

    return {
      valid: true as const,
      reportId,
      collegeName: match.name,
      courseTitle: course.title,
      courseSlug: course.slug,
      academicYear: academicYearLabel(probeIso),
      platform: 'AwareCampus',
      statement:
        'This report identifier is authentic for the institution and programme named below. It was issued by AwareCampus for an institutional student awareness outcome report.',
      disclaimer:
        'A downloaded PDF is a point-in-time export. Live console totals may change as students continue the programme. This page confirms authenticity of the report ID only and does not republish metrics.',
    };
  }
}
