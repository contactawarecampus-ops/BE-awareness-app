import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthService } from '../auth/auth.service';
import { MailService } from '../auth/mail.service';
import { createMockCache } from '../common/testing/mock-cache';
import { College } from '../entities/college.entity';
import { InviteUploadJob } from '../entities/invite-upload-job.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { CollegeCacheService } from './college-cache.service';
import { CollegeInvitesService } from './college-invites.service';

describe('CollegeInvitesService', () => {
  const college = {
    id: 'college-1',
    name: 'Demo College',
    active: true,
    isIndependentPool: false,
  };

  const colleges = {
    findOne: jest.fn(),
  };
  const students = {
    findOne: jest.fn(),
    save: jest.fn(async (x) => x),
    create: jest.fn((x) => x),
  };
  const invitations = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(async (x) => ({ id: 'inv-1', createdAt: new Date(), ...x })),
    create: jest.fn((x) => x),
    createQueryBuilder: jest.fn(),
  };
  const uploadJobs = {
    findOne: jest.fn(),
    save: jest.fn(async (x) => ({
      id: 'job-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      results: [],
      ...x,
    })),
    create: jest.fn((x) => x),
    createQueryBuilder: jest.fn(),
    query: jest.fn().mockResolvedValue([[], 0]),
    manager: {
      transaction: jest.fn(),
    },
  };
  const mail = {
    sendStudentInvite: jest.fn(async () => undefined),
  };
  const auth = {
    enrollStudentInDefaultCourse: jest.fn(async () => undefined),
    login: jest.fn(),
  };
  const mockCache = createMockCache();
  const config = {
    get: (_key: string, fallback?: string | number) => fallback,
  };

  let service: CollegeInvitesService;
  let cacheService: CollegeCacheService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockCache.store.clear();
    colleges.findOne.mockResolvedValue(college);
    uploadJobs.query.mockResolvedValue([[], 0]);

    cacheService = new CollegeCacheService(
      mockCache as never,
      config as never,
    );
    jest.spyOn(cacheService, 'invalidateCollege');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeInvitesService,
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(Student), useValue: students },
        {
          provide: getRepositoryToken(StudentInvitation),
          useValue: invitations,
        },
        {
          provide: getRepositoryToken(InviteUploadJob),
          useValue: uploadJobs,
        },
        { provide: MailService, useValue: mail },
        { provide: AuthService, useValue: auth },
        { provide: CollegeCacheService, useValue: cacheService },
      ],
    }).compile();

    service = module.get(CollegeInvitesService);
  });

  it('invites any email domain for new students and invalidates cache', async () => {
    students.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue(null);

    const result = await service.uploadInvites('college-1', {
      students: [
        {
          email: 'learner@gmail.com',
          department: 'Nursing',
          year: '2',
          fullName: 'Learner One',
        },
      ],
    });

    expect(result.summary.invited).toBe(1);
    expect(mail.sendStudentInvite).toHaveBeenCalled();
    expect(invitations.save).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: 'Learner One' }),
    );
    expect(cacheService.invalidateCollege).toHaveBeenCalledWith('college-1');
  });

  it('links independent learners to the inviting college', async () => {
    students.findOne.mockResolvedValue({
      id: 'stu-1',
      email: 'learner@gmail.com',
      collegeId: 'indie-1',
      college: { id: 'indie-1', isIndependentPool: true, name: 'Independent' },
      department: null,
      year: null,
    });
    invitations.findOne.mockResolvedValue(null);

    const result = await service.uploadInvites('college-1', {
      students: [
        {
          email: 'learner@gmail.com',
          department: 'Nursing',
          year: '2',
          fullName: 'Learner One',
        },
      ],
    });

    expect(result.summary.linked).toBe(1);
    expect(students.save).toHaveBeenCalledWith(
      expect.objectContaining({
        collegeId: 'college-1',
        firstName: 'Learner',
        lastName: 'One',
      }),
    );
    expect(cacheService.invalidateCollege).toHaveBeenCalledWith('college-1');
  });

  it('flags conflict when email belongs to another college', async () => {
    students.findOne.mockResolvedValue({
      id: 'stu-2',
      email: 'taken@gmail.com',
      collegeId: 'other-college',
      college: {
        id: 'other-college',
        isIndependentPool: false,
        name: 'Other College',
      },
    });

    const result = await service.uploadInvites('college-1', {
      students: [
        {
          email: 'taken@gmail.com',
          department: 'B.E',
          year: '3',
          fullName: 'Taken User',
        },
      ],
    });

    expect(result.summary.conflict).toBe(1);
    expect(mail.sendStudentInvite).not.toHaveBeenCalled();
    expect(cacheService.invalidateCollege).not.toHaveBeenCalled();
  });

  it('marks already_member for same-college students', async () => {
    students.findOne.mockResolvedValue({
      id: 'stu-3',
      email: 'student@democollege.edu',
      collegeId: 'college-1',
      college: { id: 'college-1', isIndependentPool: false },
      department: null,
      year: null,
    });

    const result = await service.uploadInvites('college-1', {
      students: [
        {
          email: 'student@democollege.edu',
          department: 'B.E',
          year: '2',
          fullName: 'Demo Student',
        },
      ],
    });

    expect(result.summary.alreadyMember).toBe(1);
    expect(students.save).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Demo',
        lastName: 'Student',
      }),
    );
    expect(cacheService.invalidateCollege).not.toHaveBeenCalled();
  });

  it('resends a pending invite', async () => {
    invitations.findOne.mockResolvedValue({
      id: 'inv-1',
      collegeId: 'college-1',
      email: 'a@demo.edu',
      department: 'B.E',
      year: '2',
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      linkedStudentId: null,
      createdAt: new Date(),
      tokenHash: 'old',
    });

    const result = await service.resendInvitation('college-1', 'inv-1');
    expect(result.invitation.status).toBe('pending');
    expect(mail.sendStudentInvite).toHaveBeenCalled();
    expect(cacheService.invalidateCollege).toHaveBeenCalledWith('college-1');
  });

  it('rejects resend for accepted invites', async () => {
    invitations.findOne.mockResolvedValue({
      id: 'inv-1',
      collegeId: 'college-1',
      email: 'a@demo.edu',
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.resendInvitation('college-1', 'inv-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects resend when invite is missing', async () => {
    invitations.findOne.mockResolvedValue(null);
    await expect(
      service.resendInvitation('college-1', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists invitations with pagination metadata', async () => {
    const qb: Record<string, jest.Mock> = {};
    const self = () => qb;
    for (const method of [
      'where',
      'andWhere',
      'orderBy',
      'skip',
      'take',
      'clone',
    ]) {
      qb[method] = jest.fn(self);
    }
    qb.getCount = jest.fn().mockResolvedValue(1);
    qb.getMany = jest.fn().mockResolvedValue([
      {
        id: 'inv-1',
        email: 'a@demo.edu',
        department: null,
        year: null,
        expiresAt: new Date(Date.now() + 60_000),
        usedAt: null,
        linkedStudentId: null,
        createdAt: new Date(),
      },
    ]);
    invitations.createQueryBuilder.mockReturnValue(qb);

    const result = await service.listInvitations('college-1', {
      page: 1,
      pageSize: 20,
      status: 'pending',
    });
    expect(result.pagination.total).toBe(1);
    expect(result.invitations[0].status).toBe('pending');
    expect(result.applied.status).toBe('pending');
  });

  it('rejects a second upload job while one is active', async () => {
    uploadJobs.findOne.mockResolvedValue({
      id: 'job-running',
      status: 'running',
      collegeId: 'college-1',
    });

    await expect(
      service.createUploadJob('college-1', {
        students: [
          {
            email: 'a@x.com',
            department: 'CS',
            year: '1',
            fullName: 'Ada Lovelace',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('dedupes emails before creating an upload job', async () => {
    uploadJobs.findOne.mockResolvedValue(null);

    const result = await service.createUploadJob('college-1', {
      students: [
        {
          email: 'A@x.com',
          department: 'CS',
          year: '1',
          fullName: 'Ada Lovelace',
        },
        {
          email: 'a@x.com',
          department: 'Math',
          year: '2',
          fullName: 'Ada Duplicate',
        },
      ],
    });

    expect(result.job.total).toBe(1);
    expect(uploadJobs.save).toHaveBeenCalledWith(
      expect.objectContaining({
        total: 1,
        students: [
          {
            email: 'a@x.com',
            department: 'CS',
            year: '1',
            fullName: 'Ada Lovelace',
          },
        ],
      }),
    );
  });

  it('accepts invite using CSV name only (ignores client name)', async () => {
    const token = 'a'.repeat(64);
    invitations.findOne.mockResolvedValue({
      id: 'inv-1',
      email: 'new@demo.edu',
      department: 'CS',
      year: '1',
      fullName: 'Sheet Name',
      collegeId: 'college-1',
      college,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    students.findOne.mockResolvedValue(null);
    auth.login.mockResolvedValue({
      accessToken: 'jwt',
      student: { id: 'stu-new', email: 'new@demo.edu' },
    });

    await service.acceptInviteAndAuthenticate({
      token,
      password: 'Strong@Pass1',
      privacyAccepted: true,
    });

    expect(students.create).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Sheet',
        lastName: 'Name',
        email: 'new@demo.edu',
      }),
    );
    expect(auth.login).toHaveBeenCalledWith({
      email: 'new@demo.edu',
      password: 'Strong@Pass1',
    });
  });

  it('rejects accept when invite has no CSV name', async () => {
    invitations.findOne.mockResolvedValue({
      id: 'inv-1',
      email: 'new@demo.edu',
      fullName: null,
      collegeId: 'college-1',
      college,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.acceptInviteAndAuthenticate({
        token: 'b'.repeat(64),
        password: 'Strong@Pass1',
        privacyAccepted: true,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(students.save).not.toHaveBeenCalled();
  });
});
