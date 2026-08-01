import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthService } from '../auth/auth.service';
import { MailService } from '../auth/mail.service';
import { College } from '../entities/college.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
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
  };
  const invitations = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(async (x) => ({ id: 'inv-1', ...x })),
    create: jest.fn((x) => x),
  };
  const mail = {
    sendStudentInvite: jest.fn(async () => undefined),
  };
  const auth = {
    enrollStudentInDefaultCourse: jest.fn(async () => undefined),
    login: jest.fn(),
  };

  let service: CollegeInvitesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    colleges.findOne.mockResolvedValue(college);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CollegeInvitesService,
        { provide: getRepositoryToken(College), useValue: colleges },
        { provide: getRepositoryToken(Student), useValue: students },
        {
          provide: getRepositoryToken(StudentInvitation),
          useValue: invitations,
        },
        { provide: MailService, useValue: mail },
        { provide: AuthService, useValue: auth },
      ],
    }).compile();

    service = module.get(CollegeInvitesService);
  });

  it('invites any email domain for new students', async () => {
    students.findOne.mockResolvedValue(null);
    invitations.findOne.mockResolvedValue(null);

    const result = await service.uploadInvites('college-1', {
      students: [{ email: 'learner@gmail.com', department: 'Nursing' }],
    });

    expect(result.summary.invited).toBe(1);
    expect(mail.sendStudentInvite).toHaveBeenCalled();
    expect(invitations.save).toHaveBeenCalled();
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

    const result = await service.uploadInvites('college-1', {
      students: [{ email: 'learner@gmail.com' }],
    });

    expect(result.summary.linked).toBe(1);
    expect(students.save).toHaveBeenCalledWith(
      expect.objectContaining({ collegeId: 'college-1' }),
    );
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
      students: [{ email: 'taken@gmail.com' }],
    });

    expect(result.summary.conflict).toBe(1);
    expect(mail.sendStudentInvite).not.toHaveBeenCalled();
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
      students: [{ email: 'student@democollege.edu', year: '2' }],
    });

    expect(result.summary.alreadyMember).toBe(1);
  });
});
