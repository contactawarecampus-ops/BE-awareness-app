import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CollegeModule } from '../college/college.module';
import {
  AnonymousQuestion,
  AssessmentAttempt,
  AssessmentQuestion,
  Certificate,
  CertificateCounter,
  CollegeCourseSetting,
  Course,
  CourseModule as CourseModuleEntity,
  Enrollment,
  FaqEntry,
  Lesson,
  LessonProgress,
  ModuleProgress,
  PasswordResetToken,
  ResourceLink,
  Student,
  StudentInvitation,
} from '../entities';
import { StudentAssessmentService } from './student-assessment.service';
import { StudentContentCacheService } from './student-content-cache.service';
import { StudentController } from './student.controller';
import { StudentLessonsService } from './student-lessons.service';
import { StudentResourcesService } from './student-resources.service';
import { StudentService } from './student.service';

@Module({
  imports: [
    AuthModule,
    CollegeModule,
    // In-memory store for static student content (FAQ/resources). Redis later.
    CacheModule.register({
      ttl: 60_000,
      max: 2_000,
    }),
    TypeOrmModule.forFeature([
      Student,
      Enrollment,
      Course,
      CourseModuleEntity,
      Lesson,
      LessonProgress,
      ModuleProgress,
      AssessmentAttempt,
      AssessmentQuestion,
      Certificate,
      CertificateCounter,
      ResourceLink,
      FaqEntry,
      AnonymousQuestion,
      PasswordResetToken,
      StudentInvitation,
      CollegeCourseSetting,
    ]),
  ],
  controllers: [StudentController],
  providers: [
    StudentService,
    StudentLessonsService,
    StudentAssessmentService,
    StudentResourcesService,
    StudentContentCacheService,
  ],
})
export class StudentModule {}
