import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Auth + onboarding APIs (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/auth/college-lookup', () => {
    it('returns recognised college for partner email', async () => {
      mocks.auth.resolveCollegeByEmail.mockResolvedValue({
        recognised: true,
        college: {
          id: FIXTURE_IDS.college,
          name: 'Demo College of Karnataka',
          emailDomain: 'democollege.edu',
        },
      });

      const res = await request(app.getHttpServer())
        .get('/api/auth/college-lookup')
        .query({ email: 'you@democollege.edu' })
        .expect(200);

      expect(res.body.recognised).toBe(true);
      expect(mocks.auth.resolveCollegeByEmail).toHaveBeenCalledWith(
        'you@democollege.edu',
      );
    });
  });

  describe('POST /api/auth/register', () => {
    it('creates account when payload is valid', async () => {
      mocks.auth.register.mockResolvedValue({
        accessToken: 'jwt-token',
        tokenType: 'Bearer',
        student: {
          id: 'new-id',
          firstName: 'Ananya',
          lastName: 'Rao',
          initials: 'AR',
          email: 'new@democollege.edu',
          department: null,
          year: null,
          language: 'en',
          privacyPolicyAccepted: true,
          privacyContractAccepted: false,
          onboardingCompleted: false,
          college: {
            id: FIXTURE_IDS.college,
            name: 'Demo College of Karnataka',
            emailDomain: 'democollege.edu',
          },
        },
      });

      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Ananya Rao',
          email: 'new@democollege.edu',
          password: 'Student@123',
          privacyAccepted: true,
        })
        .expect(201);

      expect(res.body.student.onboardingCompleted).toBe(false);
      expect(res.body.student.privacyPolicyAccepted).toBe(true);
    });

    it('rejects missing privacy acceptance', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Ananya Rao',
          email: 'new@democollege.edu',
          password: 'Student@123',
          privacyAccepted: false,
        })
        .expect(400);

      expect(mocks.auth.register).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns token payload for valid body', async () => {
      mocks.auth.login.mockResolvedValue({
        accessToken: 'jwt-token',
        tokenType: 'Bearer',
        student: {
          id: FIXTURE_IDS.student,
          firstName: 'Ananya',
          lastName: 'Rao',
          initials: 'AR',
          email: 'student@democollege.edu',
          department: 'B.Sc Nursing',
          year: 'Year 2',
          language: 'en',
          privacyPolicyAccepted: true,
          privacyContractAccepted: true,
          onboardingCompleted: true,
          college: {
            id: FIXTURE_IDS.college,
            name: 'Demo College of Karnataka',
            emailDomain: 'democollege.edu',
          },
        },
      });

      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'student@democollege.edu',
          password: 'Student@123',
        })
        .expect(200);

      expect(res.body.accessToken).toBe('jwt-token');
      expect(mocks.auth.login).toHaveBeenCalledWith({
        email: 'student@democollege.edu',
        password: 'Student@123',
      });
    });

    it('rejects invalid email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'Student@123' })
        .expect(400);

      expect(mocks.auth.login).not.toHaveBeenCalled();
    });

    it('rejects short password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'student@democollege.edu', password: 'short' })
        .expect(400);

      expect(mocks.auth.login).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/auth/me', () => {
    it('requires bearer token', async () => {
      await request(app.getHttpServer()).get('/api/auth/me').expect(403);
      expect(mocks.auth.me).not.toHaveBeenCalled();
    });

    it('returns current student when authorized', async () => {
      mocks.auth.me.mockResolvedValue({
        id: FIXTURE_IDS.student,
        onboardingCompleted: true,
        language: 'en',
      });

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer test-token')
        .expect(200);

      expect(res.body.id).toBe(FIXTURE_IDS.student);
      expect(mocks.auth.me).toHaveBeenCalledWith(FIXTURE_IDS.student);
    });
  });
});
