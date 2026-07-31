import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AssessmentQuestion,
  College,
  CollegeStaff,
  Course,
  CourseModule,
  Enrollment,
  FaqEntry,
  Lesson,
  LessonProgress,
  ModuleProgress,
  QuizQuestion,
  ResourceLink,
  Student,
} from '../entities';
import { SeedService } from './seed.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      College,
      CollegeStaff,
      Student,
      Course,
      CourseModule,
      Lesson,
      Enrollment,
      LessonProgress,
      ModuleProgress,
      QuizQuestion,
      AssessmentQuestion,
      ResourceLink,
      FaqEntry,
    ]),
  ],
  providers: [SeedService],
})
export class SeedModule {}
