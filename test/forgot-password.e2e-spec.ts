import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Forgot / reset password (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST forgot-password validates email', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'not-an-email' })
      .expect(400);
    expect(mocks.auth.forgotPassword).not.toHaveBeenCalled();
  });

  it('POST forgot-password always returns generic success payload', async () => {
    mocks.auth.forgotPassword.mockResolvedValue({
      message:
        "If an account exists for that email, we've sent a reset link. It expires in one hour.",
    });

    const res = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'student@democollege.edu' })
      .expect(200);

    expect(res.body.message).toMatch(/If an account exists/i);
    expect(mocks.auth.forgotPassword).toHaveBeenCalledWith({
      email: 'student@democollege.edu',
    });
  });

  it('POST reset-password rejects short tokens', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token: 'short', password: 'Student@123' })
      .expect(400);
    expect(mocks.auth.resetPassword).not.toHaveBeenCalled();
  });

  it('POST reset-password delegates valid payload', async () => {
    mocks.auth.resetPassword.mockResolvedValue({ reset: true });

    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token: 'a'.repeat(64), password: 'Student@123' })
      .expect(200);

    expect(mocks.auth.resetPassword).toHaveBeenCalledWith({
      token: 'a'.repeat(64),
      password: 'Student@123',
    });
  });
});
