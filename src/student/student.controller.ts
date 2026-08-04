import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { SubmitAskDto } from './dto/submit-ask.dto';
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { StudentAssessmentService } from './student-assessment.service';
import { StudentLessonsService } from './student-lessons.service';
import { StudentResourcesService } from './student-resources.service';
import { StudentService } from './student.service';

@Controller('student')
@UseGuards(JwtAuthGuard)
export class StudentController {
  constructor(
    private readonly student: StudentService,
    private readonly lessons: StudentLessonsService,
    private readonly assessment: StudentAssessmentService,
    private readonly resources: StudentResourcesService,
  ) {}

  @Get('profile')
  getProfile(@CurrentUser() user: AuthUser) {
    return this.student.getProfile(user.id);
  }

  @Patch('profile')
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.student.updateProfile(user.id, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Get('data-export')
  exportData(@CurrentUser() user: AuthUser) {
    return this.student.exportData(user.id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('account/delete')
  deleteAccount(@CurrentUser() user: AuthUser, @Body() _dto: DeleteAccountDto) {
    return this.student.deleteAccount(user.id);
  }

  @Get('courses')
  courses(@CurrentUser() user: AuthUser) {
    return this.student.listCourses(user.id);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.student.getDashboard(user.id);
  }

  @Patch('preferences')
  preferences(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.student.updatePreferences(user.id, dto);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('lessons/:lessonSlug')
  getLesson(
    @CurrentUser() user: AuthUser,
    @Param('lessonSlug') lessonSlug: string,
  ) {
    return this.lessons.getLesson(user.id, lessonSlug);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('lessons/:lessonSlug/complete')
  completeLesson(
    @CurrentUser() user: AuthUser,
    @Param('lessonSlug') lessonSlug: string,
  ) {
    return this.lessons.completeLesson(user.id, lessonSlug);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('assessment')
  getAssessment(@CurrentUser() user: AuthUser) {
    return this.assessment.getAssessment(user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('assessment/submit')
  submitAssessment(
    @CurrentUser() user: AuthUser,
    @Body() dto: SubmitAssessmentDto,
  ) {
    return this.assessment.submitAssessment(user.id, dto);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('certificate')
  getCertificate(@CurrentUser() user: AuthUser) {
    return this.assessment.getCertificate(user.id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('certificates')
  listCertificates(@CurrentUser() user: AuthUser) {
    return this.assessment.listCertificates(user.id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('certificates/:courseSlug')
  getCertificateForCourse(
    @CurrentUser() user: AuthUser,
    @Param('courseSlug') courseSlug: string,
  ) {
    return this.assessment.getCertificateForCourse(user.id, courseSlug);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('resources')
  listResources() {
    return this.resources.listResources();
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('faq')
  listFaq() {
    return this.resources.listFaq();
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('ask')
  submitAsk(@Body() dto: SubmitAskDto) {
    // JWT required by controller guard — identity deliberately not passed/stored
    return this.resources.submitAsk(dto);
  }
}
