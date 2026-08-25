import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { Student } from '../entities/student.entity';

const CODE_PATTERN = /^AC-\d{4}-\d{6,8}$/i;

@ApiTags('public')
@Controller('public/certificates')
export class PublicCertificatesController {
  constructor(
    @InjectRepository(Certificate)
    private readonly certificates: Repository<Certificate>,
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
  ) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':code')
  @ApiOperation({
    summary: 'Verify a certificate code (public)',
    description: 'Code format: AC-YYYY-######. Never exposes assessment score.',
  })
  @ApiParam({
    name: 'code',
    description: 'Certificate code, e.g. AC-2026-000123',
  })
  async verify(@Param('code') codeParam: string) {
    const code = codeParam.trim().toUpperCase();
    if (!CODE_PATTERN.test(code)) {
      throw new NotFoundException('Certificate not found');
    }

    const cert = await this.certificates.findOne({ where: { code } });
    if (!cert) {
      throw new NotFoundException('Certificate not found');
    }

    const student = await this.students.findOne({
      where: { id: cert.studentId },
      relations: ['college'],
    });
    const course = await this.courses.findOne({
      where: { id: cert.courseId },
      select: ['slug', 'title'],
    });
    if (!student || !course) {
      throw new NotFoundException('Certificate not found');
    }

    return {
      valid: true,
      code: cert.code,
      studentName: `${student.firstName} ${student.lastName}`,
      college: student.college.name,
      course: course.title,
      modulesCompleted: cert.modulesCompleted,
      modulesTotal: cert.modulesTotal,
      modulesLabel: `${cert.modulesCompleted} / ${cert.modulesTotal}`,
      completedOn: cert.issuedAt.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      issuedAt: cert.issuedAt.toISOString(),
      /** Public verify never exposes assessment score */
    };
  }
}
