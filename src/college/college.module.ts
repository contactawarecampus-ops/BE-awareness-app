import { PlatformDashboardController } from './platform-dashboard.controller';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { College } from '../entities/college.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { CollegeStaff } from '../entities/college-staff.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { InviteUploadJob } from '../entities/invite-upload-job.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { StaffPasswordResetToken } from '../entities/staff-password-reset-token.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { CollegeAnalyticsService } from './college-analytics.service';
import { CollegeAuthService } from './college-auth.service';
import { CollegeCacheService } from './college-cache.service';
import { CollegeController } from './college.controller';
import { CollegeDashboardService } from './college-dashboard.service';
import { CollegeInvitesService } from './college-invites.service';
import { CollegeCourseAccessService } from './college-course-access.service';
import { CollegeProgrammesService } from './college-programmes.service';
import { CollegeReportsService } from './college-reports.service';
import { CollegeStudentsService } from './college-students.service';
import { CollegeJwtStrategy } from './strategies/college-jwt.strategy';

@Module({
  imports: [
    // In-memory store. Swap to Redis via CacheModule.registerAsync + Keyv Redis later.
    CacheModule.register({
      ttl: 60_000,
      max: 1_000,
    }),
    TypeOrmModule.forFeature([
      College,
      CollegeStaff,
      CollegeCourseSetting,
      StaffPasswordResetToken,
      Student,
      StudentInvitation,
      InviteUploadJob,
      Enrollment,
      Course,
      CourseModule,
      ModuleProgress,
      Certificate,
      AssessmentAttempt,
    ]),
    PassportModule.register({ defaultStrategy: 'college-jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get<string>('JWT_SECRET') ||
          'dev-only-local-secret-min-32-chars!!',
        signOptions: {
          expiresIn: config.get('JWT_EXPIRES_IN', '1h'),
          algorithm: 'HS256',
        },
      }),
    }),
    AuthModule,
  ],
  controllers: [CollegeController, PlatformDashboardController],
  providers: [
    CollegeCacheService,
    CollegeAuthService,
    CollegeInvitesService,
    CollegeStudentsService,
    CollegeAnalyticsService,
    CollegeDashboardService,
    CollegeReportsService,
    CollegeProgrammesService,
    CollegeCourseAccessService,
    CollegeJwtStrategy,
  ],
  exports: [
    CollegeCacheService,
    CollegeAuthService,
    CollegeInvitesService,
    CollegeStudentsService,
    CollegeAnalyticsService,
    CollegeDashboardService,
    CollegeReportsService,
    CollegeProgrammesService,
    CollegeCourseAccessService,
  ],
})
export class CollegeModule {}
