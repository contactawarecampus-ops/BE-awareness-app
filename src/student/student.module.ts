import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import {
  AnonymousQuestion,
  AssessmentAttempt,
  AssessmentQuestion,
  Certificate,
  CertificateCounter,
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
import { StudentController } from './student.controller';
import { StudentLessonsService } from './student-lessons.service';
import { StudentResourcesService } from './student-resources.service';
import { StudentService } from './student.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      Student,
      Enrollment,
      Course,
      CourseModuleEntity,
      Lesson,
      LessonProgress,
      ModuleProgress,
      AssessmentQuestion,
      AssessmentAttempt,
      Certificate,
      CertificateCounter,
      ResourceLink,
      FaqEntry,
      AnonymousQuestion,
      PasswordResetToken,
      StudentInvitation,
    ]),
  ],
  controllers: [StudentController],
  providers: [
    StudentService,
    StudentLessonsService,
    StudentAssessmentService,
    StudentResourcesService,
  ],
})
export class StudentModule {}
