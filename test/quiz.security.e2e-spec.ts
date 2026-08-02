import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student module quiz security — routes removed (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeAll(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('quiz endpoints are gone even with JWT', async () => {
    await request(app.getHttpServer())
      .get('/api/student/modules/m1/quiz')
      .set('Authorization', 'Bearer test-token')
      .expect(404);
    await request(app.getHttpServer())
      .post('/api/student/modules/m1/quiz/submit')
      .set('Authorization', 'Bearer test-token')
      .send({ answers: [] })
      .expect(404);
  });

  it('assessment still requires JWT', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/student/assessment',
    );
    expect([401, 403]).toContain(res.status);
    expect(mocks.assessment.getAssessment).not.toHaveBeenCalled();
  });
});
