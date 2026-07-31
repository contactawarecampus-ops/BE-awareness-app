import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student lessons APIs (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/student/lessons/:slug requires auth', async () => {
    await request(app.getHttpServer())
      .get('/api/student/lessons/m2-l3')
      .expect(403);
  });

  it('GET /api/student/lessons/:slug returns lesson payload', async () => {
    mocks.lessons.getLesson.mockResolvedValue({
      lesson: {
        id: 'm2-l3',
        title: 'Why many STIs have no symptoms at all',
        status: 'current',
      },
      module: { id: 'm2', number: 2 },
      nextLesson: { id: 'm2-l4', status: 'locked' },
      quizAvailable: false,
    });

    const res = await request(app.getHttpServer())
      .get('/api/student/lessons/m2-l3')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(res.body.lesson.id).toBe('m2-l3');
    expect(mocks.lessons.getLesson).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2-l3',
    );
  });

  it('POST /api/student/lessons/:slug/complete completes lesson', async () => {
    mocks.lessons.completeLesson.mockResolvedValue({
      lessonId: 'm2-l3',
      status: 'done',
      nextLesson: { id: 'm2-l4', status: 'current' },
      quizUnlocked: false,
    });

    const res = await request(app.getHttpServer())
      .post('/api/student/lessons/m2-l3/complete')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(res.body.status).toBe('done');
    expect(mocks.lessons.completeLesson).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      'm2-l3',
    );
  });
});
