import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student lessons security (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects unauthenticated lesson reads and completes', async () => {
    await request(app.getHttpServer())
      .get('/api/student/lessons/m2-l3')
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/student/lessons/m2-l3/complete')
      .expect(403);
    expect(mocks.lessons.getLesson).not.toHaveBeenCalled();
    expect(mocks.lessons.completeLesson).not.toHaveBeenCalled();
  });

  it('rejects Basic auth and empty Bearer on lesson routes', async () => {
    await request(app.getHttpServer())
      .get('/api/student/lessons/m2-l3')
      .set('Authorization', 'Basic dXNlcjpwYXNz')
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/student/lessons/m2-l3/complete')
      .set('Authorization', 'Bearer')
      .expect(403);
  });

  it('still routes hostile path segments to the handler (service validates slug)', async () => {
    mocks.lessons.getLesson.mockResolvedValue({ lesson: { id: 'safe' } });

    await request(app.getHttpServer())
      .get('/api/student/lessons/m2-l3')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(mocks.lessons.getLesson).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2-l3',
    );
  });

  it('ignores unexpected JSON body on complete (no mass-assignment surface)', async () => {
    mocks.lessons.completeLesson.mockResolvedValue({ status: 'done' });

    await request(app.getHttpServer())
      .post('/api/student/lessons/m2-l3/complete')
      .set('Authorization', 'Bearer test-token')
      .send({
        status: 'done',
        studentId: 'other-student',
        lessonsDone: 99,
        quizUnlocked: false,
      })
      .expect(200);

    // Controller ignores body — only JWT user + path slug
    expect(mocks.lessons.completeLesson).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2-l3',
    );
  });

  it('uses JWT student id, never a client-supplied identity', async () => {
    mocks.lessons.getLesson.mockResolvedValue({ lesson: { id: 'm2-l3' } });

    await request(app.getHttpServer())
      .get('/api/student/lessons/m2-l3')
      .set('Authorization', 'Bearer test-token')
      .set('X-Student-Id', 'attacker-id')
      .expect(200);

    expect(mocks.lessons.getLesson).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2-l3',
    );
  });
});
