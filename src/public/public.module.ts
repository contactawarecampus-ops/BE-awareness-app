import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Certificate } from '../entities/certificate.entity';
import { College } from '../entities/college.entity';
import { Course } from '../entities/course.entity';
import { Student } from '../entities/student.entity';
import { PublicCertificatesController } from './public-certificates.controller';
import { PublicOutcomeReportsController } from './public-outcome-reports.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Certificate, Student, Course, College])],
  controllers: [PublicCertificatesController, PublicOutcomeReportsController],
})
export class PublicModule {}
