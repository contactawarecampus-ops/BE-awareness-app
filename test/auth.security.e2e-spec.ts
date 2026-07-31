import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Auth security edge cases (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects login password longer than 128 chars (bcrypt DoS guard)', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'student@democollege.edu',
        password: 'Aa1!'.padEnd(200, 'x'),
      })
      .expect(400);

    expect(mocks.auth.login).not.toHaveBeenCalled();
  });

  it('rejects register privilege / role injection fields', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Ananya Rao',
        email: 'new@democollege.edu',
        password: 'Student@123',
        privacyAccepted: true,
        role: 'admin',
        isAdmin: true,
        passwordHash: 'hacked',
      })
      .expect(400);

    expect(mocks.auth.register).not.toHaveBeenCalled();
  });

  it('rejects SQL-looking email that is not a valid address', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: "student@democollege.edu' OR '1'='1",
        password: 'Student@123',
      })
      .expect(400);

    expect(mocks.auth.login).not.toHaveBeenCalled();
  });

  it('rejects forged Authorization schemes', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Basic dXNlcjpwYXNz')
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/student/dashboard')
      .set('Authorization', 'Bearer')
      .expect(403);

    expect(mocks.auth.me).not.toHaveBeenCalled();
    expect(mocks.student.getDashboard).not.toHaveBeenCalled();
  });

  it('rejects privacyContractAccepted=false (cannot undo / forge consent)', async () => {
    await request(app.getHttpServer())
      .patch('/api/student/preferences')
      .set('Authorization', 'Bearer test-token')
      .send({ privacyContractAccepted: false })
      .expect(400);

    expect(mocks.student.updatePreferences).not.toHaveBeenCalled();
  });

  it('rejects unknown preference fields (mass assignment)', async () => {
    await request(app.getHttpServer())
      .patch('/api/student/preferences')
      .set('Authorization', 'Bearer test-token')
      .send({
        language: 'en',
        onboardingCompletedAt: '2099-01-01',
        collegeId: 'hijack',
        passwordHash: 'x',
      })
      .expect(400);

    expect(mocks.student.updatePreferences).not.toHaveBeenCalled();
  });

  it('rejects scripty language codes', async () => {
    await request(app.getHttpServer())
      .patch('/api/student/preferences')
      .set('Authorization', 'Bearer test-token')
      .send({ language: '<script>en</script>' })
      .expect(400);
  });
});
