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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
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

@ApiTags('student')
@ApiBearerAuth('student-jwt')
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
  @ApiOperation({ summary: 'Get student profile' })
  getProfile(@CurrentUser() user: AuthUser) {
    return this.student.getProfile(user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update student profile' })
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.student.updateProfile(user.id, dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Get('data-export')
  @ApiOperation({ summary: 'Export student data (privacy)' })
  exportData(@CurrentUser() user: AuthUser) {
    return this.student.exportData(user.id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('account/delete')
  @ApiOperation({ summary: 'Delete student account' })
  deleteAccount(@CurrentUser() user: AuthUser, @Body() _dto: DeleteAccountDto) {
    return this.student.deleteAccount(user.id);
  }

  @Get('courses')
  @ApiOperation({ summary: 'Awareness Hub course catalogue' })
  courses(@CurrentUser() user: AuthUser) {
    return this.student.listCourses(user.id);
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Student dashboard summary' })
  dashboard(@CurrentUser() user: AuthUser) {
    return this.student.getDashboard(user.id);
  }

  @Patch('preferences')
  @ApiOperation({
    summary: 'Update preferences / complete onboarding steps',
    description: 'Privacy contract + language / department / year.',
  })
  preferences(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.student.updatePreferences(user.id, dto);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('lessons/:lessonSlug')
  @ApiOperation({ summary: 'Get lesson content + module nav' })
  @ApiParam({ name: 'lessonSlug', type: String })
  getLesson(
    @CurrentUser() user: AuthUser,
    @Param('lessonSlug') lessonSlug: string,
  ) {
    return this.lessons.getLesson(user.id, lessonSlug);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('lessons/:lessonSlug/complete')
  @ApiOperation({ summary: 'Mark lesson complete + unlock next' })
  @ApiParam({ name: 'lessonSlug', type: String })
  completeLesson(
    @CurrentUser() user: AuthUser,
    @Param('lessonSlug') lessonSlug: string,
  ) {
    return this.lessons.completeLesson(user.id, lessonSlug);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('assessment')
  @ApiOperation({ summary: 'Get final assessment questions' })
  getAssessment(@CurrentUser() user: AuthUser) {
    return this.assessment.getAssessment(user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('assessment/submit')
  @ApiOperation({ summary: 'Submit final assessment answers' })
  submitAssessment(
    @CurrentUser() user: AuthUser,
    @Body() dto: SubmitAssessmentDto,
  ) {
    return this.assessment.submitAssessment(user.id, dto);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('certificate')
  @ApiOperation({ summary: 'Primary (HIV) certificate if earned' })
  getCertificate(@CurrentUser() user: AuthUser) {
    return this.assessment.getCertificate(user.id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('certificates')
  @ApiOperation({ summary: 'List earned certificates' })
  listCertificates(@CurrentUser() user: AuthUser) {
    return this.assessment.listCertificates(user.id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('certificates/:courseSlug')
  @ApiOperation({ summary: 'Certificate for one course' })
  @ApiParam({ name: 'courseSlug', type: String })
  getCertificateForCourse(
    @CurrentUser() user: AuthUser,
    @Param('courseSlug') courseSlug: string,
  ) {
    return this.assessment.getCertificateForCourse(user.id, courseSlug);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('resources')
  @ApiOperation({ summary: 'Curated resource links' })
  listResources() {
    return this.resources.listResources();
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('faq')
  @ApiOperation({ summary: 'In-app FAQ entries' })
  listFaq() {
    return this.resources.listFaq();
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(200)
  @Post('ask')
  @ApiOperation({
    summary: 'Anonymous ask-a-question',
    description:
      'JWT required by guard; identity is deliberately not stored with the question.',
  })
  submitAsk(@Body() dto: SubmitAskDto) {
    // JWT required by controller guard — identity deliberately not passed/stored
    return this.resources.submitAsk(dto);
  }
}
