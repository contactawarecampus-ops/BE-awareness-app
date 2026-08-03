import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { In, IsNull, MoreThan, Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { MailService } from '../auth/mail.service';
import {
  isStrongPassword,
  splitFullName,
} from '../auth/utils/password.utils';
import { sanitizePlainText } from '../common/security/sanitize';
import { College } from '../entities/college.entity';
import {
  InviteUploadJob,
  type InviteUploadJobSummary,
} from '../entities/invite-upload-job.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import {
  InviteRowResult,
  UploadInvitesResponse,
} from './dto/invite-result';
import {
  ListCollegeInvitationsDto,
  type CollegeInviteListStatus,
} from './dto/list-college-invitations.dto';
import {
  InviteStudentRowDto,
  INVITE_UPLOAD_MAX_ROWS,
  UploadInvitesDto,
} from './dto/upload-invites.dto';
import { CollegeCacheService } from './college-cache.service';

const BCRYPT_ROUNDS = 10;
const INVITE_TOKEN_BYTES = 32;
const INVITE_EXPIRY_HOURS = 72;
const INVITE_JOB_BATCH_SIZE = 50;
/** Jobs with no progress for this long are marked failed (covers process crash). */
const INVITE_JOB_STALE_MS = 10 * 60_000;

function emptyJobSummary(): InviteUploadJobSummary {
  return {
    invited: 0,
    alreadyMember: 0,
    linked: 0,
    conflict: 0,
    invalid: 0,
    resent: 0,
  };
}

function dedupeInviteRows(rows: InviteStudentRowDto[]): {
  students: InviteStudentRowDto[];
  duplicateCount: number;
} {
  const seen = new Set<string>();
  const students: InviteStudentRowDto[] = [];
  let duplicateCount = 0;
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (seen.has(email)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(email);
    const fullName = row.fullName.trim();
    students.push({
      email,
      department: row.department.trim(),
      year: row.year.trim(),
      fullName,
    });
  }
  return { students, duplicateCount };
}

function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

function clampPageSize(value: number | undefined): number {
  if (value === 10 || value === 20 || value === 50) return value;
  return 20;
}

export type CollegeInviteListStatusLabel =
  | 'pending'
  | 'expired'
  | 'accepted'
  | 'linked';

@Injectable()
export class CollegeInvitesService implements OnModuleInit {
  private readonly logger = new Logger(CollegeInvitesService.name);
  /** Single-process mutex so two HTTP requests cannot create parallel jobs. */
  private readonly createJobTail = new Map<string, Promise<unknown>>();

  constructor(
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(StudentInvitation)
    private readonly invitations: Repository<StudentInvitation>,
    @InjectRepository(InviteUploadJob)
    private readonly uploadJobs: Repository<InviteUploadJob>,
    private readonly mail: MailService,
    private readonly auth: AuthService,
    private readonly cache: CollegeCacheService,
  ) {}

  async onModuleInit() {
    const recovered = await this.failStaleUploadJobs();
    if (recovered > 0) {
      this.logger.warn(
        `Marked ${recovered} stale invite upload job(s) as failed on boot`,
      );
    }
  }

  async listInvitations(collegeId: string, query: ListCollegeInvitationsDto) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = clampPageSize(query.pageSize);
    const statusFilter: CollegeInviteListStatus = query.status ?? 'all';
    const now = new Date();

    const qb = this.invitations
      .createQueryBuilder('i')
      .where('i.collegeId = :collegeId', { collegeId });

    if (statusFilter === 'pending') {
      qb.andWhere('i.usedAt IS NULL').andWhere('i.expiresAt > :now', { now });
    } else if (statusFilter === 'expired') {
      qb.andWhere('i.usedAt IS NULL').andWhere('i.expiresAt <= :now', { now });
    } else if (statusFilter === 'accepted') {
      qb.andWhere('i.usedAt IS NOT NULL');
    }

    const total = await qb.clone().getCount();
    const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
    const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);

    const rows = await qb
      .orderBy('i.createdAt', 'DESC')
      .skip((safePage - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return {
      invitations: rows.map((row) => this.toInviteRow(row, now)),
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
      applied: {
        status: statusFilter,
      },
    };
  }

  async resendInvitation(collegeId: string, inviteId: string) {
    const college = await this.colleges.findOne({
      where: { id: collegeId, active: true, isIndependentPool: false },
    });
    if (!college) {
      throw new BadRequestException('College pilot is not active');
    }

    const invite = await this.invitations.findOne({
      where: { id: inviteId, collegeId },
    });
    if (!invite) {
      throw new NotFoundException('Invitation not found');
    }
    if (invite.usedAt) {
      throw new BadRequestException('Invitation was already accepted');
    }
    if (invite.expiresAt <= new Date()) {
      throw new BadRequestException('Invitation has expired — upload again');
    }

    const rawToken = randomBytes(INVITE_TOKEN_BYTES).toString('hex');
    invite.tokenHash = hashInviteToken(rawToken);
    invite.expiresAt = new Date(
      Date.now() + INVITE_EXPIRY_HOURS * 60 * 60_000,
    );
    await this.invitations.save(invite);

    try {
      await this.mail.sendStudentInvite({
        to: invite.email,
        collegeName: college.name,
        token: rawToken,
        expiresInHours: INVITE_EXPIRY_HOURS,
      });
    } catch (error) {
      this.logger.error(`Failed to resend invite to ${invite.email}`, error);
      throw new BadRequestException('Could not send invitation email');
    }

    await this.cache.invalidateCollege(collegeId);

    return {
      invitation: this.toInviteRow(invite, new Date()),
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

    if (
      summary.invited > 0 ||
      summary.resent > 0 ||
      summary.linked > 0
    ) {
      await this.cache.invalidateCollege(collegeId);
    }

    return { summary, results };
  }

  async createUploadJob(collegeId: string, dto: UploadInvitesDto) {
    const prev = this.createJobTail.get(collegeId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const next = prev.catch(() => undefined).then(() => gate);
    this.createJobTail.set(collegeId, next);
    await prev.catch(() => undefined);

    try {
      return await this.createUploadJobLocked(collegeId, dto);
    } finally {
      release();
      if (this.createJobTail.get(collegeId) === next) {
        this.createJobTail.delete(collegeId);
      }
    }
  }

  private async createUploadJobLocked(
    collegeId: string,
    dto: UploadInvitesDto,
  ) {
    const college = await this.colleges.findOne({
      where: { id: collegeId, active: true, isIndependentPool: false },
    });
    if (!college) {
      throw new BadRequestException('College pilot is not active');
    }

    const { students, duplicateCount } = dedupeInviteRows(dto.students);
    if (students.length === 0) {
      throw new BadRequestException('No valid student rows to upload');
    }
    if (students.length > INVITE_UPLOAD_MAX_ROWS) {
      throw new BadRequestException(
        `Maximum ${INVITE_UPLOAD_MAX_ROWS} rows per upload`,
      );
    }

    await this.failStaleUploadJobs(collegeId);

    const active = await this.uploadJobs.findOne({
      where: {
        collegeId,
        status: In(['queued', 'running']),
      },
      order: { createdAt: 'DESC' },
    });
    if (active) {
      throw new ConflictException(
        'An upload is already in progress. Wait until it finishes before uploading again.',
      );
    }

    let job: InviteUploadJob;
    try {
      job = await this.uploadJobs.save(
        this.uploadJobs.create({
          collegeId,
          status: 'queued',
          total: students.length,
          processed: 0,
          summary: emptyJobSummary(),
          students,
          results: [],
          errorMessage: null,
          startedAt: null,
          finishedAt: null,
        }),
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException(
          'An upload is already in progress. Wait until it finishes before uploading again.',
        );
      }
      throw error;
    }

    if (duplicateCount > 0) {
      this.logger.log(
        `Invite upload job ${job.id}: removed ${duplicateCount} duplicate email(s)`,
      );
    }

    void this.runUploadJob(job.id).catch(async (error) => {
      this.logger.error(`Invite upload job ${job.id} crashed`, error);
      await this.markJobFailed(
        job.id,
        error instanceof Error ? error.message : 'Upload job crashed',
      );
    });

    return this.toJobResponse(job);
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const err = error as { code?: string; driverError?: { code?: string } };
    return err.code === '23505' || err.driverError?.code === '23505';
  }

  async getUploadJob(collegeId: string, jobId: string) {
    await this.failStaleUploadJobs(collegeId);
    const job = await this.uploadJobs.findOne({
      where: { id: jobId, collegeId },
    });
    if (!job) {
      throw new NotFoundException('Upload job not found');
    }
    return this.toJobResponse(job);
  }

  async getActiveUploadJob(collegeId: string) {
    await this.failStaleUploadJobs(collegeId);
    const job = await this.uploadJobs.findOne({
      where: {
        collegeId,
        status: In(['queued', 'running']),
      },
      order: { createdAt: 'DESC' },
    });
    return job ? this.toJobResponse(job) : { job: null };
  }

  /**
   * Fail queued/running jobs with no heartbeat past the stale window.
   * Prevents a crashed process from locking uploads forever.
   */
  private async failStaleUploadJobs(
    collegeId?: string,
    repo: Repository<InviteUploadJob> = this.uploadJobs,
  ): Promise<number> {
    const staleSeconds = Math.floor(INVITE_JOB_STALE_MS / 1000);
    // Use DB NOW() so Node/DB timezone skew cannot mark brand-new jobs as stale.
    const params: unknown[] = [staleSeconds];
    let sql = `
      UPDATE invite_upload_jobs
      SET
        status = 'failed',
        "finishedAt" = NOW(),
        students = NULL,
        "errorMessage" = 'Upload stopped unexpectedly. You can upload again.',
        "updatedAt" = NOW()
      WHERE status IN ('queued', 'running')
        AND "updatedAt" < NOW() - make_interval(secs => $1)
    `;
    if (collegeId) {
      params.push(collegeId);
      sql += ` AND "collegeId" = $2`;
    }
    const result = await repo.query(sql, params);
    // pg returns result array for UPDATE; TypeORM may wrap as [rows, rowCount]
    if (Array.isArray(result) && typeof result[1] === 'number') {
      return result[1];
    }
    return 0;
  }

  private async markJobFailed(jobId: string, message: string) {
    const job = await this.uploadJobs.findOne({ where: { id: jobId } });
    if (!job || job.status === 'completed' || job.status === 'failed') {
      return;
    }
    job.status = 'failed';
    job.errorMessage = message;
    job.students = null;
    job.finishedAt = new Date();
    await this.uploadJobs.save(job);
  }

  private async runUploadJob(jobId: string) {
    const job = await this.uploadJobs.findOne({ where: { id: jobId } });
    if (!job || !job.students?.length) {
      return;
    }

    const college = await this.colleges.findOne({
      where: { id: job.collegeId, active: true, isIndependentPool: false },
    });
    if (!college) {
      job.status = 'failed';
      job.errorMessage = 'College pilot is not active';
      job.finishedAt = new Date();
      job.students = null;
      await this.uploadJobs.save(job);
      return;
    }

    job.status = 'running';
    job.startedAt = new Date();
    await this.uploadJobs.save(job);

    const rows = job.students;
    const summary = { ...job.summary };
    const results: InviteRowResult[] = [...(job.results as InviteRowResult[])];
    let mutated = false;

    try {
      for (let i = 0; i < rows.length; i += INVITE_JOB_BATCH_SIZE) {
        const batch = rows.slice(i, i + INVITE_JOB_BATCH_SIZE);
        for (const row of batch) {
          const result = await this.processInviteRow(college, row);
          results.push(result);
          this.bumpSummary(summary, result.status);
          if (
            result.status === 'invited' ||
            result.status === 'resent' ||
            result.status === 'linked'
          ) {
            mutated = true;
          }
        }

        job.processed = Math.min(i + batch.length, rows.length);
        job.summary = summary;
        job.results = results;
        // Touch updatedAt as heartbeat so stale recovery does not kill live jobs.
        await this.uploadJobs.save(job);

        await new Promise<void>((resolve) => setImmediate(resolve));
      }

      job.status = 'completed';
      job.processed = rows.length;
      job.summary = summary;
      job.results = results;
      job.students = null;
      job.finishedAt = new Date();
      await this.uploadJobs.save(job);

      if (mutated) {
        await this.cache.invalidateCollege(job.collegeId);
      }
    } catch (error) {
      this.logger.error(`Invite upload job ${jobId} failed`, error);
      job.status = 'failed';
      job.summary = summary;
      job.results = results;
      job.students = null;
      job.errorMessage =
        error instanceof Error ? error.message : 'Upload job failed';
      job.finishedAt = new Date();
      await this.uploadJobs.save(job);
      if (mutated) {
        await this.cache.invalidateCollege(job.collegeId);
      }
    }
  }

  private bumpSummary(
    summary: InviteUploadJobSummary,
    status: InviteRowResult['status'],
  ) {
    switch (status) {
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

  private toJobResponse(job: InviteUploadJob) {
    const problemResults = (job.results ?? []).filter((r) =>
      ['conflict', 'invalid'].includes(r.status),
    );
    return {
      job: {
        id: job.id,
        status: job.status,
        total: job.total,
        processed: job.processed,
        summary: job.summary,
        problemResults,
        problemCount: problemResults.length,
        errorMessage: job.errorMessage,
        createdAt: job.createdAt.toISOString(),
        startedAt: job.startedAt?.toISOString() ?? null,
        finishedAt: job.finishedAt?.toISOString() ?? null,
      },
    };
  }

  /**
   * Public preview for accept form — returns college + CSV name (locked on accept).
   * Does not consume the invite.
   */
  async previewInvitation(token: string) {
    const raw = token?.trim() ?? '';
    if (raw.length < 32) {
      throw new UnauthorizedException('Invalid or expired invitation');
    }
    const tokenHash = hashInviteToken(raw);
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

    return {
      email: invite.email,
      fullName: invite.fullName,
      department: invite.department,
      year: invite.year,
      collegeName: invite.college.name,
    };
  }

  async acceptInviteAndAuthenticate(dto: AcceptInviteDto) {
    if (!isStrongPassword(dto.password)) {
      throw new BadRequestException(
        'Password must include 8+ characters, upper and lowercase letters, a number, and a symbol',
      );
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

    // Name is owned by the college CSV — never trust a client-supplied name.
    const fullName = sanitizePlainText(invite.fullName ?? '');
    if (fullName.length < 2) {
      throw new BadRequestException(
        'This invite is missing a student name. Ask your college to re-invite you with fullName in the CSV.',
      );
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
    await this.cache.invalidateCollege(invite.collegeId);

    return this.auth.login({ email, password: dto.password });
  }

  private toInviteRow(row: StudentInvitation, now: Date) {
    const status: CollegeInviteListStatusLabel = row.usedAt
      ? row.linkedStudentId
        ? 'linked'
        : 'accepted'
      : row.expiresAt < now
        ? 'expired'
        : 'pending';

    return {
      id: row.id,
      email: row.email,
      department: row.department,
      year: row.year,
      fullName: row.fullName,
      expiresAt: row.expiresAt.toISOString(),
      usedAt: row.usedAt?.toISOString() ?? null,
      linkedStudentId: row.linkedStudentId,
      createdAt: row.createdAt.toISOString(),
      status,
    };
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
    const fullName = sanitizePlainText(row.fullName ?? '').slice(0, 120);

    if (!isValidEmail(email)) {
      return {
        email: row.email,
        status: 'invalid',
        message: 'Invalid email address',
      };
    }

    if (fullName.length < 2) {
      return {
        email,
        status: 'invalid',
        message: 'Full name is required (CSV fullName or name column)',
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
        {
          const parts = splitFullName(fullName);
          existing.firstName = parts.firstName;
          existing.lastName = parts.lastName || parts.firstName;
        }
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
        {
          const parts = splitFullName(fullName);
          existing.firstName = parts.firstName;
          existing.lastName = parts.lastName || parts.firstName;
        }
        await this.students.save(existing);

        await this.upsertInvitationRecord({
          collegeId: college.id,
          email,
          department,
          year,
          fullName,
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
      pending.fullName = fullName;
      pending.linkedStudentId = null;
      await this.invitations.save(pending);
    } else {
      await this.invitations.save(
        this.invitations.create({
          collegeId: college.id,
          email,
          department,
          year,
          fullName,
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
    fullName?: string | null;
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
      if (params.fullName) existing.fullName = params.fullName;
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
        fullName: params.fullName ?? null,
        tokenHash: hashInviteToken(rawToken),
        expiresAt: now,
        usedAt: params.markUsed ? now : null,
        linkedStudentId: params.linkedStudentId,
      }),
    );
  }
}
