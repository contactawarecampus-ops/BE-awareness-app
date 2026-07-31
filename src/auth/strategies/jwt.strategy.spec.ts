import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMockRepository } from '../../common/testing/mock-repository';
import { Student } from '../../entities/student.entity';
import { buildStudent, FIXTURE_IDS } from '../../testing/fixtures';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy (security)', () => {
  let strategy: JwtStrategy;
  const students = createMockRepository<Student>();

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'JWT_SECRET'
                ? 'unit-test-secret-at-least-32-chars!!'
                : undefined,
          },
        },
        { provide: getRepositoryToken(Student), useValue: students },
      ],
    }).compile();

    strategy = module.get(JwtStrategy);
  });

  it('loads identity from the database, ignoring forged token claims', async () => {
    students.findOne.mockResolvedValue(
      buildStudent({
        email: 'real@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    );

    const user = await strategy.validate({
      sub: FIXTURE_IDS.student,
      email: 'attacker@evil.com',
      collegeId: 'forged-college',
    });

    expect(user).toEqual({
      id: FIXTURE_IDS.student,
      email: 'real@democollege.edu',
      collegeId: FIXTURE_IDS.college,
    });
    expect(students.findOne).toHaveBeenCalledWith({
      where: { id: FIXTURE_IDS.student },
      select: ['id', 'email', 'collegeId'],
    });
  });

  it('rejects tokens for deleted accounts', async () => {
    students.findOne.mockResolvedValue(null);

    await expect(
      strategy.validate({
        sub: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects payloads without a subject', async () => {
    await expect(strategy.validate({})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(students.findOne).not.toHaveBeenCalled();
  });
});
