import {
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createMockRepository } from '../common/testing/mock-repository';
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
import {
  buildCollege,
  buildCourse,
  buildStudent,
  FIXTURE_IDS,
} from '../testing/fixtures';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';

jest.mock('bcrypt');

describe('AuthService (auth + onboarding)', () => {
  let service: AuthService;
  const students = createMockRepository<Student>();
  const colleges = createMockRepository<College>();
  const courses = createMockRepository<Course>();
  const modules = createMockRepository<CourseModule>();
  const enrollments = createMockRepository<Enrollment>();
  const lessons = createMockRepository<Lesson>();
  const lessonProgress = createMockRepository<LessonProgress>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const resetTokens = createMockRepository<PasswordResetToken>();
  const courseSettings = createMockRepository<CollegeCourseSetting>();
  const mail = {
    sendPasswordReset: jest.fn().mockResolvedValue(undefined),
  };
  const jwt = {
    signAsync: jest.fn().mockResolvedValue('jwt-token'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    resetTokens.createQueryBuilder = jest.fn();
    resetTokens.update = jest.fn().mockResolvedValue({ affected: 0 });
    resetTokens.create = jest.fn((v) => v);
    resetTokens.save = jest.fn(async (v) => v);
    courseSettings.find.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(Student), useValue: students },
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(Course), useValue: courses },
        { provide: getRepositoryToken(CourseModule), useValue: modules },
        { provide: getRepositoryToken(Enrollment), useValue: enrollments },
        { provide: getRepositoryToken(Lesson), useValue: lessons },
        {
          provide: getRepositoryToken(LessonProgress),
          useValue: lessonProgress,
        },
        {
          provide: getRepositoryToken(ModuleProgress),
          useValue: moduleProgress,
        },
        {
          provide: getRepositoryToken(PasswordResetToken),
          useValue: resetTokens,
        },
        {
          provide: getRepositoryToken(CollegeCourseSetting),
          useValue: courseSettings,
        },
        { provide: JwtService, useValue: jwt },
        { provide: MailService, useValue: mail },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('resolveCollegeByEmail', () => {
    it('never maps students by email domain (invites own college membership)', () => {
      const college = buildCollege();
      colleges.findOne.mockResolvedValue(college);

      expect(service.resolveCollegeByEmail('you@democollege.edu')).toEqual({
        recognised: false,
        independentAllowed: true,
      });
      expect(colleges.findOne).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    const validDto = {
      fullName: 'Ananya Rao',
      email: 'new@democollege.edu',
      password: 'Student@123',
      privacyAccepted: true as const,
    };

    it('creates student in Independent pool (college attach is invite-only)', async () => {
      const indie = buildCollege({
        id: 'indie-1',
        name: 'Independent Learners',
        emailDomain: 'independent.awarecampus',
        isIndependentPool: true,
      });
      colleges.findOne.mockResolvedValue(indie);
      students.findOne
        .mockResolvedValueOnce(null) // email uniqueness check
        .mockResolvedValueOnce({
          id: 'new-student',
          collegeId: indie.id,
        } as Student); // enrollInDefaultCourse
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      students.create.mockImplementation((v) => v);
      students.save.mockImplementation(async (v) => ({
        ...v,
        id: 'new-student',
        collegeId: indie.id,
      }));
      courses.find.mockResolvedValue([buildCourse()]);
      courseSettings.find.mockResolvedValue([]);
      enrollments.findOne.mockResolvedValue(null);
      enrollments.create.mockImplementation((v) => v);
      enrollments.save.mockResolvedValue({});
      modules.findOne.mockResolvedValue({ id: 'm1-id' });
      moduleProgress.exist.mockResolvedValue(false);
      lessons.findOne.mockResolvedValue({ id: 'l1-id', minutes: 5 });
      moduleProgress.create.mockImplementation((v) => v);
      lessonProgress.create.mockImplementation((v) => v);
      moduleProgress.save.mockResolvedValue({});
      lessonProgress.save.mockResolvedValue({});

      const result = await service.register(validDto);

      expect(students.save).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Ananya',
          lastName: 'Rao',
          email: 'new@democollege.edu',
          collegeId: indie.id,
          privacyPolicyAcceptedAt: expect.any(Date),
          privacyContractAcceptedAt: null,
          onboardingCompletedAt: null,
        }),
      );
      expect(enrollments.save).toHaveBeenCalled();
      expect(result.accessToken).toBe('jwt-token');
      expect(result.student.privacyPolicyAccepted).toBe(true);
      expect(result.student.onboardingCompleted).toBe(false);
      expect(result.student.affiliation).toBe('independent');
    });

    it('rejects weak password', async () => {
      colleges.findOne.mockResolvedValue(
        buildCollege({ isIndependentPool: true }),
      );

      await expect(
        service.register({ ...validDto, password: 'password' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects duplicate email without confirming the account exists', async () => {
      colleges.findOne.mockResolvedValue(
        buildCollege({ isIndependentPool: true }),
      );
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      students.findOne.mockResolvedValue(buildStudent());

      await expect(service.register(validDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(bcrypt.hash).toHaveBeenCalled();
      expect(students.save).not.toHaveBeenCalled();
    });

    it('hashes password even when email already exists (timing hardening)', async () => {
      colleges.findOne.mockResolvedValue(
        buildCollege({ isIndependentPool: true }),
      );
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      students.findOne.mockResolvedValue(buildStudent());

      await expect(service.register(validDto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(bcrypt.hash).toHaveBeenCalledWith('Student@123', 10);
    });
  });

  describe('login', () => {
    it('returns access token and public student on valid credentials', async () => {
      const student = buildStudent();
      students.findOne.mockResolvedValue(student);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login({
        email: '  Student@DemoCollege.EDU ',
        password: 'Student@123',
      });

      expect(students.findOne).toHaveBeenCalledWith({
        where: { email: 'student@democollege.edu' },
        relations: ['college'],
      });
      expect(result).toEqual({
        accessToken: 'jwt-token',
        tokenType: 'Bearer',
        student: expect.objectContaining({
          id: FIXTURE_IDS.student,
          initials: 'AR',
          onboardingCompleted: true,
          language: 'en',
        }),
      });
    });

    it('still runs password compare when email is unknown (timing hardening)', async () => {
      students.findOne.mockResolvedValue(null);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({
          email: 'ghost@democollege.edu',
          password: 'Student@123',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(bcrypt.compare).toHaveBeenCalled();
    });

    it('uses the same error for wrong password and missing user', async () => {
      students.findOne.mockResolvedValue(null);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({
          email: 'ghost@democollege.edu',
          password: 'Student@123',
        }),
      ).rejects.toThrow('Invalid email or password');

      students.findOne.mockResolvedValue(buildStudent());
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({
          email: 'student@democollege.edu',
          password: 'WrongPass1!',
        }),
      ).rejects.toThrow('Invalid email or password');
    });
  });

  describe('me', () => {
    it('returns the current public student profile', async () => {
      students.findOne.mockResolvedValue(buildStudent());

      await expect(service.me(FIXTURE_IDS.student)).resolves.toEqual(
        expect.objectContaining({
          id: FIXTURE_IDS.student,
          onboardingCompleted: true,
          privacyContractAccepted: true,
        }),
      );
    });

    it('throws NotFound when student id is unknown', async () => {
      students.findOne.mockResolvedValue(null);

      await expect(service.me('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('forgotPassword', () => {
    const message =
      "If an account exists for that email, we've sent a reset link. It expires in one hour.";

    it('returns the same message when email is unknown', async () => {
      students.findOne.mockResolvedValue(null);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.forgotPassword({ email: 'ghost@democollege.edu' }),
      ).resolves.toEqual({ message });

      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
      expect(resetTokens.save).not.toHaveBeenCalled();
    });

    it('stores a hashed token and mails the raw token when account exists', async () => {
      students.findOne.mockResolvedValue({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
      });

      await expect(
        service.forgotPassword({ email: 'student@democollege.edu' }),
      ).resolves.toEqual({ message });

      expect(resetTokens.save).toHaveBeenCalledWith(
        expect.objectContaining({
          studentId: FIXTURE_IDS.student,
          tokenHash: expect.any(String),
        }),
      );
      const saved = resetTokens.save.mock.calls[0][0];
      expect(saved.tokenHash).toHaveLength(64);

      expect(mail.sendPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'student@democollege.edu',
          resetToken: expect.any(String),
          expiresInMinutes: 60,
        }),
      );
      const raw = mail.sendPasswordReset.mock.calls[0][0].resetToken;
      expect(raw).not.toBe(saved.tokenHash);
      expect(raw.length).toBe(64);
    });
  });

  describe('resetPassword', () => {
    it('rejects weak passwords', async () => {
      await expect(
        service.resetPassword({
          token: 'a'.repeat(64),
          password: 'weak',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects invalid or expired tokens', async () => {
      resetTokens.findOne.mockResolvedValue(null);

      await expect(
        service.resetPassword({
          token: 'a'.repeat(64),
          password: 'Student@123',
        }),
      ).rejects.toThrow('Reset link is invalid or has expired');
    });

    it('updates password and consumes the token', async () => {
      resetTokens.findOne.mockResolvedValue({
        id: 'tok-1',
        studentId: FIXTURE_IDS.student,
        tokenHash: 'hash',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });
      students.findOne.mockResolvedValue(buildStudent());
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hash');

      await expect(
        service.resetPassword({
          token: 'a'.repeat(64),
          password: 'Student@123',
        }),
      ).resolves.toEqual({ reset: true });

      expect(students.save).toHaveBeenCalledWith(
        expect.objectContaining({ passwordHash: 'new-hash' }),
      );
      expect(resetTokens.save).toHaveBeenCalledWith(
        expect.objectContaining({ usedAt: expect.any(Date) }),
      );
    });
  });
});
