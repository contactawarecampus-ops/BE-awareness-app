import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { MailService } from '../auth/mail.service';
import {
  isStrongPassword,
  splitFullName,
} from '../auth/utils/password.utils';
import { sanitizePlainText } from '../common/security/sanitize';
import { College } from '../entities/college.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import {
  InviteRowResult,
  UploadInvitesResponse,
} from './dto/invite-result';
import {
  InviteStudentRowDto,
  UploadInvitesDto,
} from './dto/upload-invites.dto';

const BCRYPT_ROUNDS = 10;
const INVITE_TOKEN_BYTES = 32;
const INVITE_EXPIRY_HOURS = 72;

function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

@Injectable()
export class CollegeInvitesService {
  private readonly logger = new Logger(CollegeInvitesService.name);

  constructor(
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(StudentInvitation)
    private readonly invitations: Repository<StudentInvitation>,
    private readonly mail: MailService,
    private readonly auth: AuthService,
  ) {}

  async listInvitations(collegeId: string) {
    const rows = await this.invitations.find({
      where: { collegeId },
      order: { createdAt: 'DESC' },
      take: 50,
    });

    return {
      invitations: rows.map((row) => ({
        id: row.id,
        email: row.email,
        department: row.department,
        year: row.year,
        expiresAt: row.expiresAt.toISOString(),
        usedAt: row.usedAt?.toISOString() ?? null,
        linkedStudentId: row.linkedStudentId,
        createdAt: row.createdAt.toISOString(),
        status: row.usedAt
          ? row.linkedStudentId
            ? 'linked'
            : 'accepted'
          : row.expiresAt < new Date()
            ? 'expired'
            : 'pending',
      })),
    };
  }

  async uploadInvites(
    collegeId: string,
    dto: UploadInvitesDto,
  ): Promise<UploadInvitesResponse> {
    const college = await this.colleges.findOne({
      where: { id: collegeId, active: true, isIndependentPool: false },
    });
    if (!college) {
      throw new BadRequestException('College pilot is not active');
    }

    const results: InviteRowResult[] = [];
    const summary = {
      invited: 0,
      alreadyMember: 0,
      linked: 0,
      conflict: 0,
      invalid: 0,
      resent: 0,
    };

    for (const row of dto.students) {
      const result = await this.processInviteRow(college, row);
      results.push(result);
      switch (result.status) {
        case 'invited':
          summary.invited += 1;
          break;
        case 'already_member':
          summary.alreadyMember += 1;
          break;
        case 'linked':
          summary.linked += 1;
          break;
        case 'conflict':
          summary.conflict += 1;
          break;
        case 'invalid':
          summary.invalid += 1;
          break;
        case 'resent':
          summary.resent += 1;
          break;
      }
    }

    return { summary, results };
  }

  async acceptInviteAndAuthenticate(dto: AcceptInviteDto) {
    if (!isStrongPassword(dto.password)) {
      throw new BadRequestException(
        'Password must include 8+ characters, upper and lowercase letters, a number, and a symbol',
      );
    }

    const fullName = sanitizePlainText(dto.fullName);
    if (fullName.length < 2) {
      throw new BadRequestException('Full name is required');
    }

    const tokenHash = hashInviteToken(dto.token.trim());
    const invite = await this.invitations.findOne({
      where: {
        tokenHash,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      relations: ['college'],
    });

    if (!invite?.college?.active || invite.college.isIndependentPool) {
      throw new UnauthorizedException('Invalid or expired invitation');
    }

    const email = invite.email.toLowerCase();
    const existing = await this.students.findOne({
      where: { email },
      select: ['id'],
    });
    if (existing) {
      throw new BadRequestException(
        'An account already exists for this email — sign in instead',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const { firstName, lastName } = splitFullName(fullName);
    const now = new Date();

    const student = await this.students.save(
      this.students.create({
        firstName,
        lastName: lastName || firstName,
        email,
        passwordHash,
        collegeId: invite.collegeId,
        department: invite.department,
        year: invite.year,
        language: 'en',
        privacyPolicyAcceptedAt: now,
        privacyContractAcceptedAt: null,
        onboardingCompletedAt: null,
      }),
    );
    student.college = invite.college;

    invite.usedAt = now;
    await this.invitations.save(invite);

    await this.auth.enrollStudentInDefaultCourse(student.id);

    return this.auth.login({ email, password: dto.password });
  }

  private async processInviteRow(
    college: College,
    row: InviteStudentRowDto,
  ): Promise<InviteRowResult> {
    const email = sanitizePlainText(row.email).toLowerCase().slice(0, 254);
    const department = row.department
      ? sanitizePlainText(row.department).slice(0, 80)
      : null;
    const year = row.year ? sanitizePlainText(row.year).slice(0, 40) : null;

    if (!isValidEmail(email)) {
      return {
        email: row.email,
        status: 'invalid',
        message: 'Invalid email address',
      };
    }

    const existing = await this.students.findOne({
      where: { email },
      relations: ['college'],
    });

    if (existing) {
      if (existing.collegeId === college.id) {
        if (department) existing.department = department;
        if (year) existing.year = year;
        await this.students.save(existing);
        return {
          email,
          status: 'already_member',
          message: 'Already registered with this college',
        };
      }

      if (existing.college?.isIndependentPool) {
        existing.collegeId = college.id;
        if (department) existing.department = department;
        if (year) existing.year = year;
        await this.students.save(existing);

        await this.upsertInvitationRecord({
          collegeId: college.id,
          email,
          department,
          year,
          linkedStudentId: existing.id,
          markUsed: true,
        });

        return {
          email,
          status: 'linked',
          message: 'Independent account linked to this college',
        };
      }

      return {
        email,
        status: 'conflict',
        message: `Already registered with another college (${existing.college?.name ?? 'unknown'})`,
      };
    }

    const pending = await this.invitations.findOne({
      where: {
        collegeId: college.id,
        email,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });

    const rawToken = randomBytes(INVITE_TOKEN_BYTES).toString('hex');
    const tokenHash = hashInviteToken(rawToken);
    const expiresAt = new Date(
      Date.now() + INVITE_EXPIRY_HOURS * 60 * 60_000,
    );

    if (pending) {
      pending.tokenHash = tokenHash;
      pending.expiresAt = expiresAt;
      pending.department = department ?? pending.department;
      pending.year = year ?? pending.year;
      pending.linkedStudentId = null;
      await this.invitations.save(pending);
    } else {
      await this.invitations.save(
        this.invitations.create({
          collegeId: college.id,
          email,
          department,
          year,
          tokenHash,
          expiresAt,
          usedAt: null,
          linkedStudentId: null,
        }),
      );
    }

    try {
      await this.mail.sendStudentInvite({
        to: email,
        collegeName: college.name,
        token: rawToken,
        expiresInHours: INVITE_EXPIRY_HOURS,
      });
    } catch (error) {
      this.logger.error(`Failed to send invite to ${email}`, error);
      return {
        email,
        status: 'invalid',
        message: 'Invite saved but email failed to send',
      };
    }

    return {
      email,
      status: pending ? 'resent' : 'invited',
      message: pending
        ? 'Invitation resent'
        : 'Invitation sent — any email domain accepted',
    };
  }

  private async upsertInvitationRecord(params: {
    collegeId: string;
    email: string;
    department: string | null;
    year: string | null;
    linkedStudentId: string;
    markUsed: boolean;
  }) {
    const existing = await this.invitations.findOne({
      where: { collegeId: params.collegeId, email: params.email },
    });
    const now = new Date();
    if (existing) {
      existing.department = params.department ?? existing.department;
      existing.year = params.year ?? existing.year;
      existing.linkedStudentId = params.linkedStudentId;
      if (params.markUsed) existing.usedAt = now;
      await this.invitations.save(existing);
      return;
    }

    const rawToken = randomBytes(INVITE_TOKEN_BYTES).toString('hex');
    await this.invitations.save(
      this.invitations.create({
        collegeId: params.collegeId,
        email: params.email,
        department: params.department,
        year: params.year,
        tokenHash: hashInviteToken(rawToken),
        expiresAt: now,
        usedAt: params.markUsed ? now : null,
        linkedStudentId: params.linkedStudentId,
      }),
    );
  }
}
