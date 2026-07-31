import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student assessment + certificate (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET assessment requires JWT', async () => {
    await request(app.getHttpServer())
      .get('/api/student/assessment')
      .expect(403);
    expect(mocks.assessment.getAssessment).not.toHaveBeenCalled();
  });

  it('GET assessment delegates JWT identity', async () => {
    mocks.assessment.getAssessment.mockResolvedValue({ questionCount: 20 });

    await request(app.getHttpServer())
      .get('/api/student/assessment')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(mocks.assessment.getAssessment).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
    );
  });

  it('POST submit validates answers array', async () => {
    await request(app.getHttpServer())
      .post('/api/student/assessment/submit')
      .set('Authorization', 'Bearer test-token')
      .send({ answers: [] })
      .expect(400);
    expect(mocks.assessment.submitAssessment).not.toHaveBeenCalled();
  });

  it('POST submit rejects non-boolean answers', async () => {
    await request(app.getHttpServer())
      .post('/api/student/assessment/submit')
      .set('Authorization', 'Bearer test-token')
      .send({ answers: [{ questionId: 'fa-q01', answer: 'yes' }] })
      .expect(400);
    expect(mocks.assessment.submitAssessment).not.toHaveBeenCalled();
  });

  it('POST submit uses JWT student and valid payload', async () => {
    mocks.assessment.submitAssessment.mockResolvedValue({
      passed: true,
      percent: 85,
    });

    await request(app.getHttpServer())
      .post('/api/student/assessment/submit')
      .set('Authorization', 'Bearer test-token')
      .send({
        answers: [{ questionId: 'fa-q01', answer: false }],
      })
      .expect(200);

    expect(mocks.assessment.submitAssessment).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
      { answers: [{ questionId: 'fa-q01', answer: false }] },
    );
  });

  it('GET certificate requires JWT', async () => {
    await request(app.getHttpServer())
      .get('/api/student/certificate')
      .expect(403);
  });

  it('GET certificate delegates JWT identity', async () => {
    mocks.assessment.getCertificate.mockResolvedValue({
      code: 'AC-2026-000001',
    });

    await request(app.getHttpServer())
      .get('/api/student/certificate')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(mocks.assessment.getCertificate).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
    );
  });
});
