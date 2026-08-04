import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { MailService } from '../auth/mail.service';
import { isStrongPassword, splitFullName } from '../auth/utils/password.utils';
import { College } from '../entities/college.entity';
import { CollegeStaff } from '../entities/college-staff.entity';
import { StaffPasswordResetToken } from '../entities/staff-password-reset-token.entity';
import { sanitizePlainText } from '../common/security/sanitize';
import { CollegeForgotPasswordDto } from './dto/college-forgot-password.dto';
import { CollegeLoginDto } from './dto/college-login.dto';
import { CollegeResetPasswordDto } from './dto/college-reset-password.dto';
import { RegisterCollegeDto } from './dto/register-college.dto';
import { toPublicCollegeStaff } from './mappers/public-staff.mapper';

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_BYTES = 32;
const FORGOT_EXPIRY_MINUTES = 60;
/** Activation / first set-password link — longer window so ops can follow up */
const SET_PASSWORD_EXPIRY_MINUTES = 60 * 72; // 72h
const FORGOT_PASSWORD_MESSAGE =
  'If that email is registered for an active college, you will receive reset instructions shortly.';
const REGISTER_MESSAGE =
  'Thanks — we received your college registration. We will review and activate your pilot shortly.';

const LOGIN_TIMING_DUMMY_HASH =
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G2oQ.YeW5xqK2.';

function hashResetToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

@Injectable()
export class CollegeAuthService {
  private readonly logger = new Logger(CollegeAuthService.name);

  constructor(
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(CollegeStaff)
    private readonly staff: Repository<CollegeStaff>,
    @InjectRepository(StaffPasswordResetToken)
    private readonly resetTokens: Repository<StaffPasswordResetToken>,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  async registerCollege(dto: RegisterCollegeDto) {
    const collegeName = sanitizePlainText(dto.collegeName).slice(0, 160);
    const contactName = sanitizePlainText(dto.contactName).slice(0, 120);
    const workEmail = sanitizePlainText(dto.workEmail)
      .toLowerCase()
      .slice(0, 254);
    const contactPhone = sanitizePlainText(dto.contactPhone).slice(0, 32);
    const message = sanitizePlainText(dto.message).slice(0, 2000);

    const existingName = await this.colleges.findOne({
      where: { name: collegeName },
      select: ['id'],
    });
    if (existingName) {
      throw new ConflictException(
        'A college with this name is already registered',
      );
    }

    const existingStaff = await this.staff.findOne({
      where: { email: workEmail },
      select: ['id'],
    });
    if (existingStaff) {
      throw new ConflictException(
        'This work email is already registered as college staff',
      );
    }

    // Keep a unique placeholder domain for DB uniqueness; student mapping is invite-based.
    const emailDomain = await this.allocateRegistrationDomain(workEmail);

    const college = await this.colleges.save(
      this.colleges.create({
        name: collegeName,
        emailDomain,
        contactPhone,
        active: false,
        isIndependentPool: false,
        registrationMessage: message,
        activatedAt: null,
      }),
    );

    const { firstName, lastName } = splitFullName(contactName);
    await this.staff.save(
      this.staff.create({
        firstName,
        lastName: lastName || 'Admin',
        email: workEmail,
        passwordHash: null,
        collegeId: college.id,
      }),
    );

    this.logger.log(
      `College registered (inactive): ${college.name} contact=${workEmail} phone=${contactPhone}`,
    );

    try {
      await this.mail.sendCollegeRegistrationEmails({
        contactName,
        collegeName,
        workEmail,
        contactPhone,
        message,
      });
    } catch (error) {
      // Registration must succeed even if notify/ack email fails.
      this.logger.error(
        `College registration saved but email notify/ack failed for ${workEmail}`,
        error,
      );
    }

    return { message: REGISTER_MESSAGE, registered: true as const };
  }

  /** Unique placeholder for colleges.emailDomain (not used for student signup). */
  private async allocateRegistrationDomain(workEmail: string): Promise<string> {
    const at = workEmail.lastIndexOf('@');
    const base =
      at > 0
        ? workEmail
            .slice(at + 1)
            .toLowerCase()
            .replace(/[^a-z0-9.-]/g, '')
            .slice(0, 180)
        : 'college';
    const safeBase = base.length >= 3 ? base : 'college.local';

    for (let i = 0; i < 8; i += 1) {
      const candidate =
        i === 0 ? safeBase : `${safeBase}.reg${Date.now().toString(36)}${i}`;
      const taken = await this.colleges.findOne({
        where: { emailDomain: candidate },
        select: ['id'],
      });
      if (!taken) return candidate;
    }

    return `college.reg.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Ops activation: set active=true, email set-password link to primary staff.
   * Prefer `npm run activate-college` over raw SQL so credentials email is sent.
   */
  async activateCollege(lookup: {
    collegeId?: string;
    emailDomain?: string;
  }): Promise<{
    collegeId: string;
    name: string;
    staffEmail: string;
  }> {
    let college: College | null = null;
    if (lookup.collegeId) {
      college = await this.colleges.findOne({
        where: { id: lookup.collegeId },
      });
    } else if (lookup.emailDomain) {
      college = await this.colleges.findOne({
        where: { emailDomain: lookup.emailDomain.toLowerCase().trim() },
      });
    }

    if (!college) {
      throw new BadRequestException('College not found');
    }

    const staffMember = await this.staff.findOne({
      where: { collegeId: college.id },
      order: { createdAt: 'ASC' },
    });
    if (!staffMember) {
      throw new BadRequestException('No staff contact found for this college');
    }

    college.active = true;
    college.activatedAt = college.activatedAt ?? new Date();
    await this.colleges.save(college);

    const rawToken = randomBytes(RESET_TOKEN_BYTES).toString('hex');
    const tokenHash = hashResetToken(rawToken);

    await this.resetTokens.update(
      { staffId: staffMember.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const expiresAt = new Date(
      Date.now() + SET_PASSWORD_EXPIRY_MINUTES * 60_000,
    );
    await this.resetTokens.save(
      this.resetTokens.create({
        staffId: staffMember.id,
        tokenHash,
        expiresAt,
        usedAt: null,
      }),
    );

    const contactName =
      `${staffMember.firstName} ${staffMember.lastName}`.trim();
    try {
      await this.mail.sendStaffSetPassword({
        to: staffMember.email,
        contactName,
        collegeName: college.name,
        token: rawToken,
        expiresInMinutes: SET_PASSWORD_EXPIRY_MINUTES,
      });
    } catch (error) {
      this.logger.error('Failed to send staff set-password email', error);
      throw new BadRequestException(
        'College activated but credentials email failed — check mail config and re-run activate',
      );
    }

    this.logger.log(
      `College activated: ${college.name} → set-password emailed to ${staffMember.email}`,
    );

    return {
      collegeId: college.id,
      name: college.name,
      staffEmail: staffMember.email,
    };
  }

  async login(dto: CollegeLoginDto) {
    const email = sanitizePlainText(dto.email).toLowerCase().slice(0, 254);
    const staffMember = await this.staff.findOne({
      where: { email },
      relations: ['college'],
    });

    if (!staffMember?.passwordHash || !staffMember.college?.active) {
      await bcrypt.compare(dto.password, LOGIN_TIMING_DUMMY_HASH);
      throw new UnauthorizedException('Invalid email or password');
    }

    const ok = await bcrypt.compare(dto.password, staffMember.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(staffMember);
  }

  async me(staffId: string) {
    const staffMember = await this.staff.findOne({
      where: { id: staffId },
      relations: ['college'],
    });
    if (!staffMember?.college) {
      throw new UnauthorizedException('Invalid session');
    }
    if (!staffMember.college.active) {
      throw new UnauthorizedException('College pilot is not active');
    }
    return toPublicCollegeStaff(staffMember);
  }

  async forgotPassword(dto: CollegeForgotPasswordDto) {
    const email = sanitizePlainText(dto.email).toLowerCase().slice(0, 254);
    const rawToken = randomBytes(RESET_TOKEN_BYTES).toString('hex');
    const tokenHash = hashResetToken(rawToken);

    const staffMember = await this.staff.findOne({
      where: { email },
      relations: ['college'],
    });

    if (
      !staffMember ||
      !staffMember.passwordHash ||
      !staffMember.college?.active
    ) {
      await bcrypt.compare(rawToken, LOGIN_TIMING_DUMMY_HASH);
      return { message: FORGOT_PASSWORD_MESSAGE };
    }

    await this.resetTokens.update(
      { staffId: staffMember.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const expiresAt = new Date(Date.now() + FORGOT_EXPIRY_MINUTES * 60_000);
    await this.resetTokens.save(
      this.resetTokens.create({
        staffId: staffMember.id,
        tokenHash,
        expiresAt,
        usedAt: null,
      }),
    );

    try {
      await this.mail.sendStaffPasswordReset({
        to: staffMember.email,
        resetToken: rawToken,
        expiresInMinutes: FORGOT_EXPIRY_MINUTES,
      });
    } catch (error) {
      this.logger.error('Failed to send staff password reset email', error);
    }

    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(dto: CollegeResetPasswordDto) {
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

    const staffMember = await this.staff.findOne({
      where: { id: record.staffId },
      relations: ['college'],
    });
    if (!staffMember?.college?.active) {
      throw new BadRequestException('Reset link is invalid or has expired');
    }

    staffMember.passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.staff.save(staffMember);

    record.usedAt = new Date();
    await this.resetTokens.save(record);

    await this.resetTokens.update(
      { staffId: staffMember.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    return { reset: true as const };
  }

  private async buildAuthResponse(
    staffMember: CollegeStaff & { college: College },
  ) {
    const accessToken = await this.jwt.signAsync({
      sub: staffMember.id,
      email: staffMember.email,
      collegeId: staffMember.collegeId,
      role: 'college_staff',
    });

    return {
      accessToken,
      tokenType: 'Bearer' as const,
      staff: toPublicCollegeStaff(staffMember),
    };
  }
}
