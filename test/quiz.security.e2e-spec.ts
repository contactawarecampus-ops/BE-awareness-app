import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student module quiz security (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects unauthenticated get and submit', async () => {
    await request(app.getHttpServer())
      .get('/api/student/modules/m1/quiz')
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/student/modules/m1/quiz/submit')
      .send({ answers: [{ questionId: 'm1-q1', optionId: 'a' }] })
      .expect(403);
    expect(mocks.quizzes.getQuiz).not.toHaveBeenCalled();
    expect(mocks.quizzes.submitQuiz).not.toHaveBeenCalled();
  });

  it('ignores client-supplied student identity headers', async () => {
    mocks.quizzes.getQuiz.mockResolvedValue({ questionCount: 5 });

    await request(app.getHttpServer())
      .get('/api/student/modules/m2/quiz')
      .set('Authorization', 'Bearer test-token')
      .set('X-Student-Id', 'attacker-id')
      .expect(200);

    expect(mocks.quizzes.getQuiz).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2',
    );
  });

  it('rejects non-Bearer auth schemes', async () => {
    await request(app.getHttpServer())
      .get('/api/student/modules/m2/quiz')
      .set('Authorization', 'Basic dXNlcjpwYXNz')
      .expect(403);
  });
});
