import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student module quiz (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET quiz requires JWT', async () => {
    await request(app.getHttpServer())
      .get('/api/student/modules/m2/quiz')
      .expect(403);
    expect(mocks.quizzes.getQuiz).not.toHaveBeenCalled();
  });

  it('GET quiz delegates JWT identity + module id', async () => {
    mocks.quizzes.getQuiz.mockResolvedValue({
      module: { id: 'm2' },
      questionCount: 5,
      questions: [],
    });

    await request(app.getHttpServer())
      .get('/api/student/modules/m2/quiz')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(mocks.quizzes.getQuiz).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2',
    );
  });

  it('POST submit validates body shape', async () => {
    await request(app.getHttpServer())
      .post('/api/student/modules/m2/quiz/submit')
      .set('Authorization', 'Bearer test-token')
      .send({ answers: 'not-an-array' })
      .expect(400);
    expect(mocks.quizzes.submitQuiz).not.toHaveBeenCalled();
  });

  it('POST submit rejects empty answers', async () => {
    await request(app.getHttpServer())
      .post('/api/student/modules/m2/quiz/submit')
      .set('Authorization', 'Bearer test-token')
      .send({ answers: [] })
      .expect(400);
    expect(mocks.quizzes.submitQuiz).not.toHaveBeenCalled();
  });

  it('POST submit uses JWT student and valid answer payload', async () => {
    mocks.quizzes.submitQuiz.mockResolvedValue({ score: '5 / 5' });

    await request(app.getHttpServer())
      .post('/api/student/modules/m2/quiz/submit')
      .set('Authorization', 'Bearer test-token')
      .send({
        answers: [{ questionId: 'm2-q1', optionId: 'c' }],
      })
      .expect(200);

    expect(mocks.quizzes.submitQuiz).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2',
      { answers: [{ questionId: 'm2-q1', optionId: 'c' }] },
    );
  });

  it('POST submit rejects unknown body fields', async () => {
    await request(app.getHttpServer())
      .post('/api/student/modules/m2/quiz/submit')
      .set('Authorization', 'Bearer test-token')
      .send({
        answers: [{ questionId: 'm2-q1', optionId: 'c' }],
        studentId: 'attacker',
        score: '99 / 5',
      })
      .expect(400);
    expect(mocks.quizzes.submitQuiz).not.toHaveBeenCalled();
  });
});
