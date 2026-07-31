import { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { FIXTURE_IDS } from '../testing/fixtures';

describe('AuthController', () => {
  let controller: AuthController;
  const auth = {
    login: jest.fn(),
    me: jest.fn(),
    register: jest.fn(),
    resolveCollegeByEmail: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = {
            id: FIXTURE_IDS.student,
            email: 'student@democollege.edu',
            collegeId: FIXTURE_IDS.college,
          };
          return true;
        },
      })
      .compile();

    controller = module.get(AuthController);
  });

  it('delegates college lookup', async () => {
    auth.resolveCollegeByEmail.mockResolvedValue({ recognised: true });
    await expect(
      controller.collegeLookup('you@democollege.edu'),
    ).resolves.toEqual({ recognised: true });
  });

  it('delegates register', async () => {
    auth.register.mockResolvedValue({ accessToken: 't' });
    await expect(
      controller.register({
        fullName: 'Ananya Rao',
        email: 'new@democollege.edu',
        password: 'Student@123',
        privacyAccepted: true,
      }),
    ).resolves.toEqual({ accessToken: 't' });
  });

  it('delegates login to AuthService', async () => {
    auth.login.mockResolvedValue({ accessToken: 't' });
    await expect(
      controller.login({
        email: 'student@democollege.edu',
        password: 'Student@123',
      }),
    ).resolves.toEqual({ accessToken: 't' });
  });

  it('delegates me to AuthService with current user id', async () => {
    auth.me.mockResolvedValue({ id: FIXTURE_IDS.student });
    await expect(
      controller.me({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).resolves.toEqual({ id: FIXTURE_IDS.student });
    expect(auth.me).toHaveBeenCalledWith(FIXTURE_IDS.student);
  });

  it('delegates forgotPassword', async () => {
    auth.forgotPassword.mockResolvedValue({ message: 'ok' });
    await expect(
      controller.forgotPassword({ email: 'student@democollege.edu' }),
    ).resolves.toEqual({ message: 'ok' });
  });

  it('delegates resetPassword', async () => {
    auth.resetPassword.mockResolvedValue({ reset: true });
    await expect(
      controller.resetPassword({
        token: 'a'.repeat(64),
        password: 'Student@123',
      }),
    ).resolves.toEqual({ reset: true });
  });
});
