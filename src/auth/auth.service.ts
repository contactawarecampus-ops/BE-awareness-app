import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { IsNull, MoreThan, QueryFailedError, Repository } from 'typeorm';
import {
  LOGIN_TIMING_DUMMY_HASH,
  sanitizePlainText,
} from '../common/security/sanitize';
import {
  INDEPENDENT_COLLEGE_DOMAIN,
  INDEPENDENT_COLLEGE_NAME,
} from '../common/constants/independent-college';
import { resolveCourseStartable } from '../college/college-course-enablement';
import { College } from '../entities/college.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { bootstrapInitialProgress } from '../student/bootstrap-initial-progress';

import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { MailService } from './mail.service';
import { toPublicStudent } from './mappers/public-student.mapper';
import { isStrongPassword, splitFullName } from './utils/password.utils';

const BCRYPT_ROUNDS = 10;
const RESET_TOKEN_BYTES = 32;
const RESET_EXPIRY_MINUTES = 60;

const FORGOT_PASSWORD_MESSAGE =
  "If an account exists for that email, we've sent a reset link. It expires in one hour.";

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    typeof (error as QueryFailedError & { code?: string }).code === 'string' &&
    (error as QueryFailedError & { code?: string }).code === '23505'
  );
}

function hashResetToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CourseModule)
    private readonly modules: Repository<CourseModule>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectRepository(CollegeCourseSetting)
    private readonly courseSettings: Repository<CollegeCourseSetting>,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  /**
   * Domain lookup is no longer used to attach students to colleges.
   * College membership comes only from staff CSV invites (bound by collegeId).
   * Kept for API compatibility — always unrecognised so clients don't auto-map.
   */
  resolveCollegeByEmail(_email: string) {
    return { recognised: false as const, independentAllowed: true as const };
  }

  async register(dto: RegisterDto) {
    const email = sanitizePlainText(dto.email).toLowerCase();
    const fullName = sanitizePlainText(dto.fullName);

    // Self-serve signup always lands in the Independent pool.
    // Partner colleges attach students only via CSV invite upload.
    const college = await this.ensureIndependentCollege();

    if (fullName.length < 2) {
      throw new BadRequestException('Full name is required');
    }

    if (!isStrongPassword(dto.password)) {
      throw new BadRequestException(
        'Password must include 8+ characters, upper and lowercase letters, and a number',
      );
    }

    // Always hash before existence branch so timing does not leak "email taken"
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const existing = await this.students.findOne({
      where: { email },
      select: ['id'],
    });
    if (existing) {
      throw new BadRequestException(
        'Unable to create an account with this email',
      );
    }

    const { firstName, lastName } = splitFullName(fullName);
    const now = new Date();

    let student: Student;
    try {
      student = await this.students.save(
        this.students.create({
          firstName,
          lastName: lastName || firstName,
          email,
          passwordHash,
          collegeId: college.id,
          language: 'en',
          department: null,
          year: null,
          privacyPolicyAcceptedAt: now,
          privacyContractAcceptedAt: null,
          onboardingCompletedAt: null,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new BadRequestException(
          'Unable to create an account with this email',
        );
      }
      throw error;
    }

    student.college = college;

    await this.enrollStudentInDefaultCourse(student.id);

    return this.buildAuthResponse(student);
  }

  /** Shared with college invite accept / claim flows. */
  async enrollStudentInDefaultCourse(studentId: string) {
    return this.enrollInDefaultCourse(studentId);
  }

  async ensureIndependentCollege(): Promise<College> {
    const existing = await this.colleges.findOne({
      where: [
        { emailDomain: INDEPENDENT_COLLEGE_DOMAIN },
        { isIndependentPool: true },
      ],
    });
    if (existing) {
      if (!existing.active || !existing.isIndependentPool) {
        existing.active = true;
        existing.isIndependentPool = true;
        existing.name = INDEPENDENT_COLLEGE_NAME;
        existing.emailDomain = INDEPENDENT_COLLEGE_DOMAIN;
        existing.activatedAt = existing.activatedAt ?? new Date();
        return this.colleges.save(existing);
      }
      return existing;
    }

    return this.colleges.save(
      this.colleges.create({
        name: INDEPENDENT_COLLEGE_NAME,
        emailDomain: INDEPENDENT_COLLEGE_DOMAIN,
        active: true,
        isIndependentPool: true,
        activatedAt: new Date(),
        registrationMessage: null,
      }),
    );
  }

  async login(dto: LoginDto) {
    const email = sanitizePlainText(dto.email).toLowerCase();
    const student = await this.students.findOne({
      where: { email },
      relations: ['college'],
    });

    const hash = student?.passwordHash ?? LOGIN_TIMING_DUMMY_HASH;
    const ok = await bcrypt.compare(dto.password, hash);

    if (!student || !ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(student);
  }

  async me(studentId: string) {
    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    return toPublicStudent(student);
  }

  /**
   * Always returns the same message. Does not reveal whether the email exists.
   * Raw reset tokens are emailed (stubbed) and only a SHA-256 hash is stored.
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const email = sanitizePlainText(dto.email).toLowerCase().slice(0, 254);
    const rawToken = randomBytes(RESET_TOKEN_BYTES).toString('hex');
    const tokenHash = hashResetToken(rawToken);

    const student = await this.students.findOne({
      where: { email },
      select: ['id', 'email'],
    });

    // Timing pad when no account — mirrors a bcrypt work factor cheaply enough
    if (!student) {
      await bcrypt.compare(rawToken, LOGIN_TIMING_DUMMY_HASH);
      return { message: FORGOT_PASSWORD_MESSAGE };
    }

    await this.resetTokens.update(
      { studentId: student.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const expiresAt = new Date(Date.now() + RESET_EXPIRY_MINUTES * 60_000);
    await this.resetTokens.save(
      this.resetTokens.create({
        studentId: student.id,
        tokenHash,
        expiresAt,
        usedAt: null,
      }),
    );

    try {
      await this.mail.sendPasswordReset({
        to: student.email,
        resetToken: rawToken,
        expiresInMinutes: RESET_EXPIRY_MINUTES,
      });
    } catch (error) {
      this.logger.error('Failed to send password reset email', error);
      // Still return generic message — do not leak mailer failures to clients
    }

    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(dto: ResetPasswordDto) {
    if (!isStrongPassword(dto.password)) {
      throw new BadRequestException(
        'Password must include 8+ characters, upper and lowercase letters, and a number',
      );
    }

    const tokenHash = hashResetToken(dto.token.trim());
    const record = await this.resetTokens.findOne({
      where: {
        tokenHash,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });

    if (!record) {
      throw new BadRequestException('Reset link is invalid or has expired');
    }

    const student = await this.students.findOne({
      where: { id: record.studentId },
    });
    if (!student) {
      throw new BadRequestException('Reset link is invalid or has expired');
    }

    student.passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.students.save(student);

    record.usedAt = new Date();
    await this.resetTokens.save(record);

    await this.resetTokens.update(
      { studentId: student.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    return { reset: true as const };
  }

  private async enrollInDefaultCourse(studentId: string) {
    const student = await this.students.findOne({ where: { id: studentId } });
    if (!student) {
      return;
    }

    const available = await this.courses.find({
      where: { status: 'available' },
      order: { sortOrder: 'ASC' },
    });
    if (available.length === 0) {
      return;
    }

    const settings = student.collegeId
      ? await this.courseSettings.find({
          where: { collegeId: student.collegeId },
        })
      : [];
    const settingsByCourseId = new Map(
      settings.map((row) => [row.courseId, row]),
    );

    const startable = available.filter((course) =>
      resolveCourseStartable(course.slug, settingsByCourseId.get(course.id)),
    );

    const course =
      startable.find((c) => c.slug === HIV_COURSE_SLUG) ??
      startable[0] ??
      null;

    if (!course) {
      return;
    }

    const existing = await this.enrollments.findOne({
      where: { studentId, courseId: course.id },
    });
    if (!existing) {
      try {
        await this.enrollments.save(
          this.enrollments.create({
            studentId,
            courseId: course.id,
          }),
        );
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
      }
    }

    // Unlock only module 1 + its first lesson; later rows are created on complete.
    await bootstrapInitialProgress(
      {
        modules: this.modules,
        lessons: this.lessons,
        moduleProgress: this.moduleProgress,
        lessonProgress: this.lessonProgress,
      },
      studentId,
      course.id,
    );
  }

  private async buildAuthResponse(student: Student) {
    const accessToken = await this.jwt.signAsync({
      sub: student.id,
      email: student.email,
      collegeId: student.collegeId,
    });

    return {
      accessToken,
      tokenType: 'Bearer' as const,
      student: toPublicStudent(student),
    };
  }
}
