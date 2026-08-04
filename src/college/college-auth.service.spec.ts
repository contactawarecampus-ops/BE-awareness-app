import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConflictException } from '@nestjs/common';
import { CollegeAuthService } from './college-auth.service';
import { MailService } from '../auth/mail.service';
import { College } from '../entities/college.entity';
import { CollegeStaff } from '../entities/college-staff.entity';
import { StaffPasswordResetToken } from '../entities/staff-password-reset-token.entity';

describe('CollegeAuthService', () => {
  let service: CollegeAuthService;
  const colleges = {
    findOne: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => ({ id: 'college-1', ...x })),
  };
  const staff = {
    findOne: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => ({ id: 'staff-1', ...x })),
  };
  const resetTokens = {
    update: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn(),
    findOne: jest.fn(),
  };
  const mail = {
    sendStaffSetPassword: jest.fn(),
    sendStaffPasswordReset: jest.fn(),
    sendCollegeRegistrationEmails: jest.fn(),
  };
  const jwt = { signAsync: jest.fn(async () => 'token') };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeAuthService,
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(CollegeStaff), useValue: staff },
        {
          provide: getRepositoryToken(StaffPasswordResetToken),
          useValue: resetTokens,
        },
        { provide: JwtService, useValue: jwt },
        { provide: MailService, useValue: mail },
      ],
    }).compile();

    service = module.get(CollegeAuthService);
  });

  it('registers an inactive college and staff contact', async () => {
    colleges.findOne.mockResolvedValue(null);
    staff.findOne.mockResolvedValue(null);

    const result = await service.registerCollege({
      contactName: 'Dr Priya Sharma',
      collegeName: 'Pilot College',
      workEmail: 'dean@pilot.edu',
      contactPhone: '+91 98765 43210',
      message: 'We want to pilot with nursing students this term.',
    });

    expect(result.registered).toBe(true);
    expect(colleges.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Pilot College',
        emailDomain: 'pilot.edu',
        contactPhone: '+91 98765 43210',
        active: false,
        isIndependentPool: false,
      }),
    );
    expect(staff.save).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'dean@pilot.edu',
        passwordHash: null,
        collegeId: 'college-1',
      }),
    );
    expect(mail.sendCollegeRegistrationEmails).toHaveBeenCalledWith({
      contactName: 'Dr Priya Sharma',
      collegeName: 'Pilot College',
      workEmail: 'dean@pilot.edu',
      contactPhone: '+91 98765 43210',
      message: 'We want to pilot with nursing students this term.',
    });
  });

  it('still succeeds when registration emails fail', async () => {
    colleges.findOne.mockResolvedValue(null);
    staff.findOne.mockResolvedValue(null);
    mail.sendCollegeRegistrationEmails.mockRejectedValueOnce(
      new Error('Resend down'),
    );

    const result = await service.registerCollege({
      contactName: 'Dr Priya Sharma',
      collegeName: 'Pilot College',
      workEmail: 'dean@pilot.edu',
      contactPhone: '+91 98765 43210',
      message: 'We want to pilot with nursing students this term.',
    });

    expect(result.registered).toBe(true);
    expect(colleges.save).toHaveBeenCalled();
  });

  it('rejects duplicate college names', async () => {
    colleges.findOne.mockResolvedValueOnce({ id: 'existing' });

    await expect(
      service.registerCollege({
        contactName: 'A B',
        collegeName: 'Pilot College',
        workEmail: 'a@other.edu',
        contactPhone: '08012345678',
        message: 'Enough characters here.',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mail.sendCollegeRegistrationEmails).not.toHaveBeenCalled();
  });
});
