import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student profile (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires JWT for get and patch', async () => {
    await request(app.getHttpServer()).get('/api/student/profile').expect(403);
    await request(app.getHttpServer())
      .patch('/api/student/profile')
      .send({ firstName: 'Ananya' })
      .expect(403);
  });

  it('GET profile uses JWT identity', async () => {
    mocks.student.getProfile.mockResolvedValue({
      id: FIXTURE_IDS.student,
      emailEditable: false,
    });

    await request(app.getHttpServer())
      .get('/api/student/profile')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(mocks.student.getProfile).toHaveBeenCalledWith(FIXTURE_IDS.student);
  });

  it('PATCH profile rejects email changes and unknown fields', async () => {
    await request(app.getHttpServer())
      .patch('/api/student/profile')
      .set('Authorization', 'Bearer test-token')
      .send({ email: 'attacker@evil.com', firstName: 'Ananya' })
      .expect(400);
    expect(mocks.student.updateProfile).not.toHaveBeenCalled();
  });

  it('PATCH profile accepts allowed fields', async () => {
    mocks.student.updateProfile.mockResolvedValue({ firstName: 'Ananya' });

    await request(app.getHttpServer())
      .patch('/api/student/profile')
      .set('Authorization', 'Bearer test-token')
      .send({ firstName: 'Ananya', language: 'kn', department: 'B.Com' })
      .expect(200);

    expect(mocks.student.updateProfile).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      { firstName: 'Ananya', language: 'kn', department: 'B.Com' },
    );
  });
});
