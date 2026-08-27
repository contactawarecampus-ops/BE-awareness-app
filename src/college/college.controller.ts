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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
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

@ApiTags('college')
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
  @ApiOperation({ summary: 'Register college for a pilot (public)' })
  register(@Body() dto: RegisterCollegeDto) {
    return this.collegeAuth.registerCollege(dto);
  }

  @Post('auth/login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'College staff login',
    description: 'Returns Bearer accessToken for college-jwt routes.',
  })
  login(@Body() dto: CollegeLoginDto) {
    return this.collegeAuth.login(dto);
  }

  @Post('auth/forgot-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request staff password reset email' })
  forgotPassword(@Body() dto: CollegeForgotPasswordDto) {
    return this.collegeAuth.forgotPassword(dto);
  }

  @Post('auth/reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reset staff password with token' })
  resetPassword(@Body() dto: CollegeResetPasswordDto) {
    return this.collegeAuth.resetPassword(dto);
  }

  @Get('auth/me')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'Current college staff session' })
  me(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeAuth.me(user.id);
  }

  /** Staff — overview: summary cards + funnel + dept + student preview. */
  @Get('dashboard')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'College dashboard aggregates' })
  getDashboard(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: CollegeAnalyticsQueryDto,
  ) {
    return this.collegeDashboard.getDashboard(user.collegeId, query);
  }

  /** Staff — enrolled students for a programme (default: HIV). */
  @Get('students')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'List enrolled students (aggregate-safe fields)' })
  listStudents(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: ListCollegeStudentsDto,
  ) {
    return this.collegeStudents.listStudents(user.collegeId, query);
  }

  /** Staff — module funnel + department completion (aggregate only). */
  @Get('analytics')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'Module funnel + department analytics' })
  getAnalytics(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: CollegeAnalyticsQueryDto,
  ) {
    return this.collegeAnalytics.getAnalytics(user.collegeId, query);
  }

  /** Staff — awareness programmes available for reporting. */
  @Get('reports')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'List programmes available for reports' })
  listReports(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeReports.listProgrammes(user.collegeId);
  }

  /** Staff — Hub visibility + lock controls for live programmes. */
  @Get('programmes')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'List student Hub programmes + visibility' })
  listStudentProgrammes(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeProgrammes.listProgrammes(user.collegeId);
  }

  /** Staff — update Visible / Locked for one live programme. */
  @Patch('programmes/:courseSlug')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'Update programme Visible / Locked' })
  @ApiParam({ name: 'courseSlug', type: String })
  setStudentProgramme(
    @CurrentUser() user: CollegeAuthUser,
    @Param('courseSlug') courseSlug: string,
    @Body() dto: UpdateCollegeProgrammeDto,
  ) {
    return this.collegeProgrammes.updateProgramme(
      user.collegeId,
      courseSlug,
      dto,
    );
  }

  /** Staff — outcome report for one available programme. */
  @Get('reports/:courseSlug')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'Outcome report for one programme' })
  @ApiParam({ name: 'courseSlug', type: String })
  getReport(
    @CurrentUser() user: CollegeAuthUser,
    @Param('courseSlug') courseSlug: string,
  ) {
    return this.collegeReports.getProgrammeReport(user.collegeId, courseSlug);
  }

  /** Staff — start async invite upload job (max 1000; one active job per college). */
  @Post('invitations/jobs')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start async invite upload job' })
  createInviteUploadJob(
    @CurrentUser() user: CollegeAuthUser,
    @Body() dto: UploadInvitesDto,
  ) {
    return this.invites.createUploadJob(user.collegeId, dto);
  }

  /** Staff — active upload job for this college (if any). */
  @Get('invitations/jobs/active')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'Get active invite upload job' })
  getActiveInviteUploadJob(@CurrentUser() user: CollegeAuthUser) {
    return this.invites.getActiveUploadJob(user.collegeId);
  }

  /** Staff — poll upload job progress. */
  @Get('invitations/jobs/:jobId')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'Poll invite upload job by id' })
  @ApiParam({ name: 'jobId', type: String })
  getInviteUploadJob(
    @CurrentUser() user: CollegeAuthUser,
    @Param('jobId') jobId: string,
  ) {
    return this.invites.getUploadJob(user.collegeId, jobId);
  }

  /** Staff — upload student emails via async job (same as /invitations/jobs). */
  @Post('invitations')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Upload invites (alias of POST /invitations/jobs)',
  })
  uploadInvites(
    @CurrentUser() user: CollegeAuthUser,
    @Body() dto: UploadInvitesDto,
  ) {
    return this.invites.createUploadJob(user.collegeId, dto);
  }

  @Get('invitations')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @ApiOperation({ summary: 'List invitation rows' })
  listInvites(
    @CurrentUser() user: CollegeAuthUser,
    @Query() query: ListCollegeInvitationsDto,
  ) {
    return this.invites.listInvitations(user.collegeId, query);
  }

  /** Staff — resend a pending invitation email. */
  @Post('invitations/:id/resend')
  @UseGuards(CollegeJwtAuthGuard)
  @ApiBearerAuth('college-jwt')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Resend a pending invitation' })
  @ApiParam({ name: 'id', type: String })
  resendInvite(@CurrentUser() user: CollegeAuthUser, @Param('id') id: string) {
    return this.invites.resendInvitation(user.collegeId, id);
  }

  /** Public — preview invite (email + optional CSV name) without consuming it */
  @Get('invitations/preview')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Preview invite token (public)' })
  @ApiQuery({ name: 'token', required: true, type: String })
  previewInvite(@Query('token') token: string) {
    return this.invites.previewInvitation(token);
  }

  /** Public — student accepts invite link and creates account */
  @Post('invitations/accept')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Accept invite + create student session (public)',
  })
  acceptInvite(@Body() dto: AcceptInviteDto) {
    return this.invites.acceptInviteAndAuthenticate(dto);
  }
}
