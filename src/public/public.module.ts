import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Certificate } from '../entities/certificate.entity';
import { College } from '../entities/college.entity';
import { Course } from '../entities/course.entity';
import { Student } from '../entities/student.entity';
import { ContactController } from './contact.controller';
import { PublicCertificatesController } from './public-certificates.controller';
import { PublicOutcomeReportsController } from './public-outcome-reports.controller';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Certificate, Student, Course, College]),
  ],
  controllers: [
    ContactController,
    PublicCertificatesController,
    PublicOutcomeReportsController,
  ],
})
export class PublicModule {}
