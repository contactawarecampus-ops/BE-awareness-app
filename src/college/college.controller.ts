import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeAuthService } from './college-auth.service';
import { CollegeDashboardService } from './college-dashboard.service';
import { CollegeInvitesService } from './college-invites.service';
import { CollegeProgrammesService } from './college-programmes.service';
import { CollegeReportsService } from './college-reports.service';
import { CollegeStudentsService } from './college-students.service';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { CollegeAnalyticsQueryDto } from './dto/college-analytics-query.dto';
import { CollegeForgotPasswordDto } from './dto/college-forgot-password.dto';
import { CollegeLoginDto } from './dto/college-login.dto';
import { CollegeResetPasswordDto } from './dto/college-reset-password.dto';
import { ListCollegeInvitationsDto } from './dto/list-college-invitations.dto';
import { ListCollegeStudentsDto } from './dto/list-college-students.dto';
import { RegisterCollegeDto } from './dto/register-college.dto';
import { UpdateCollegeProgrammeDto } from './dto/update-college-programme.dto';
import { UploadInvitesDto } from './dto/upload-invites.dto';
import { CollegeJwtAuthGuard } from './guards/college-jwt-auth.guard';
import type { CollegeAuthUser } from './strategies/college-jwt.strategy';

@Controller('college')
export class CollegeController {
  constructor(
    private readonly collegeAuth: CollegeAuthService,
    private readonly invites: CollegeInvitesService,
    private readonly collegeStudents: CollegeStudentsService,
    private readonly collegeAnalytics: CollegeAnalyticsService,
    private readonly collegeDashboard: CollegeDashboardService,
    private readonly collegeReports: CollegeReportsService,
    private readonly collegeProgrammes: CollegeProgrammesService,
  ) {}

  /** Public — pilot registration (creates inactive college + staff contact) */
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() dto: RegisterCollegeDto) {
    return this.collegeAuth.registerCollege(dto);
  }

  @Post('auth/login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login(@Body() dto: CollegeLoginDto) {
    return this.collegeAuth.login(dto);
  }

  @Post('auth/forgot-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  forgotPassword(@Body() dto: CollegeForgotPasswordDto) {
    return this.collegeAuth.forgotPassword(dto);
  }

  @Post('auth/reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(@Body() dto: CollegeResetPasswordDto) {
    return this.collegeAuth.resetPassword(dto);
  }

  @Get('auth/me')
  @UseGuards(CollegeJwtAuthGuard)
  me(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeAuth.me(user.id);
  }

  /** Staff — overview: summary cards + funnel + dept + student preview. */
  @Get('dashboard')
  @UseGuards(CollegeJwtAuthGuard)
  getDashboard(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: CollegeAnalyticsQueryDto,
  ) {
    return this.collegeDashboard.getDashboard(user.collegeId, query);
  }

  /** Staff — enrolled students for a programme (default: HIV). */
  @Get('students')
  @UseGuards(CollegeJwtAuthGuard)
  listStudents(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: ListCollegeStudentsDto,
  ) {
    return this.collegeStudents.listStudents(user.collegeId, query);
  }

  /** Staff — module funnel + department completion (aggregate only). */
  @Get('analytics')
  @UseGuards(CollegeJwtAuthGuard)
  getAnalytics(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: CollegeAnalyticsQueryDto,
  ) {
    return this.collegeAnalytics.getAnalytics(user.collegeId, query);
  }

  /** Staff — awareness programmes available for reporting. */
  @Get('reports')
  @UseGuards(CollegeJwtAuthGuard)
  listReports(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeReports.listProgrammes(user.collegeId);
  }

  /** Staff — which live programmes students can see (enable/disable). */
  @Get('programmes')
  @UseGuards(CollegeJwtAuthGuard)
  listStudentProgrammes(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeProgrammes.listProgrammes(user.collegeId);
  }

  /** Staff — toggle student visibility for one live programme. */
  @Patch('programmes/:courseSlug')
  @UseGuards(CollegeJwtAuthGuard)
  setStudentProgramme(
    @CurrentUser() user: CollegeAuthUser,
    @Param('courseSlug') courseSlug: string,
    @Body() dto: UpdateCollegeProgrammeDto,
  ) {
    return this.collegeProgrammes.setProgrammeEnabled(
      user.collegeId,
      courseSlug,
      dto.enabled,
    );
  }

  /** Staff — outcome report for one available programme. */
  @Get('reports/:courseSlug')
  @UseGuards(CollegeJwtAuthGuard)
  getReport(
    @CurrentUser() user: CollegeAuthUser,
    @Param('courseSlug') courseSlug: string,
  ) {
    return this.collegeReports.getProgrammeReport(user.collegeId, courseSlug);
  }

  /** Staff — start async invite upload job (max 1000; one active job per college). */
  @Post('invitations/jobs')
  @UseGuards(CollegeJwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  createInviteUploadJob(
    @CurrentUser() user: CollegeAuthUser,
    @Body() dto: UploadInvitesDto,
  ) {
    return this.invites.createUploadJob(user.collegeId, dto);
  }

  /** Staff — active upload job for this college (if any). */
  @Get('invitations/jobs/active')
  @UseGuards(CollegeJwtAuthGuard)
  getActiveInviteUploadJob(@CurrentUser() user: CollegeAuthUser) {
    return this.invites.getActiveUploadJob(user.collegeId);
  }

  /** Staff — poll upload job progress. */
  @Get('invitations/jobs/:jobId')
  @UseGuards(CollegeJwtAuthGuard)
  getInviteUploadJob(
    @CurrentUser() user: CollegeAuthUser,
    @Param('jobId') jobId: string,
  ) {
    return this.invites.getUploadJob(user.collegeId, jobId);
  }

  /** Staff — upload student emails via async job (same as /invitations/jobs). */
  @Post('invitations')
  @UseGuards(CollegeJwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  uploadInvites(
    @CurrentUser() user: CollegeAuthUser,
    @Body() dto: UploadInvitesDto,
  ) {
    return this.invites.createUploadJob(user.collegeId, dto);
  }

  @Get('invitations')
  @UseGuards(CollegeJwtAuthGuard)
  listInvites(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: ListCollegeInvitationsDto,
  ) {
    return this.invites.listInvitations(user.collegeId, query);
  }

  /** Staff — resend a pending invitation email. */
  @Post('invitations/:id/resend')
  @UseGuards(CollegeJwtAuthGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  resendInvite(@CurrentUser() user: CollegeAuthUser, @Param('id') id: string) {
    return this.invites.resendInvitation(user.collegeId, id);
  }

  /** Public — preview invite (email + optional CSV name) without consuming it */
  @Get('invitations/preview')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  previewInvite(@Query('token') token: string) {
    return this.invites.previewInvitation(token);
  }

  /** Public — student accepts invite link and creates account */
  @Post('invitations/accept')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  acceptInvite(@Body() dto: AcceptInviteDto) {
    return this.invites.acceptInviteAndAuthenticate(dto);
  }
}
