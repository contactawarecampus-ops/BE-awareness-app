import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student module quiz routes removed (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeAll(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET module quiz returns 404', async () => {
    await request(app.getHttpServer())
      .get('/api/student/modules/m2/quiz')
      .set('Authorization', 'Bearer test-token')
      .expect(404);
  });

  it('POST module quiz submit returns 404', async () => {
    await request(app.getHttpServer())
      .post('/api/student/modules/m2/quiz/submit')
      .set('Authorization', 'Bearer test-token')
      .send({ answers: [{ questionId: 'm2-q1', optionId: 'c' }] })
      .expect(404);
  });

  it('final assessment route remains available', async () => {
    mocks.assessment.getAssessment.mockResolvedValue({ questionCount: 20 });
    const res = await request(app.getHttpServer())
      .get('/api/student/assessment')
      .set('Authorization', 'Bearer test-token')
      .expect(200);
    expect(res.body.questionCount).toBe(20);
  });
});
