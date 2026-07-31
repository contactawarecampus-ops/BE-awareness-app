import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student resources + ask/FAQ (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires JWT for resources, faq, and ask', async () => {
    await request(app.getHttpServer())
      .get('/api/student/resources')
      .expect(403);
    await request(app.getHttpServer()).get('/api/student/faq').expect(403);
    await request(app.getHttpServer())
      .post('/api/student/ask')
      .send({
        question: 'Can you get HIV from sharing a water bottle?',
        category: 'HIV & testing',
      })
      .expect(403);
  });

  it('GET resources and faq succeed with JWT', async () => {
    mocks.resources.listResources.mockResolvedValue({
      resources: [{ id: 'naco-helpline', title: 'NACO helpline' }],
    });
    mocks.resources.listFaq.mockResolvedValue({
      items: [{ id: 'water-bottle', question: 'Q?', answer: 'A' }],
    });

    await request(app.getHttpServer())
      .get('/api/student/resources')
      .set('Authorization', 'Bearer test-token')
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/student/faq')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(mocks.resources.listResources).toHaveBeenCalledWith();
    expect(mocks.resources.listFaq).toHaveBeenCalledWith();
  });

  it('POST ask rejects short questions and invalid categories', async () => {
    await request(app.getHttpServer())
      .post('/api/student/ask')
      .set('Authorization', 'Bearer test-token')
      .send({ question: 'too short', category: 'HIV & testing' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/student/ask')
      .set('Authorization', 'Bearer test-token')
      .send({
        question: 'Can you get HIV from sharing a water bottle?',
        category: 'Not a real category',
      })
      .expect(400);

    expect(mocks.resources.submitAsk).not.toHaveBeenCalled();
  });

  it('POST ask accepts valid payload and never forwards studentId', async () => {
    mocks.resources.submitAsk.mockResolvedValue({ accepted: true });

    await request(app.getHttpServer())
      .post('/api/student/ask')
      .set('Authorization', 'Bearer test-token')
      .send({
        question: 'Can you get HIV from sharing a water bottle?',
        category: 'HIV & testing',
        studentId: 'attacker-id',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/student/ask')
      .set('Authorization', 'Bearer test-token')
      .send({
        question: 'Can you get HIV from sharing a water bottle?',
        category: 'HIV & testing',
      })
      .expect(200);

    expect(mocks.resources.submitAsk).toHaveBeenCalledWith({
      question: 'Can you get HIV from sharing a water bottle?',
      category: 'HIV & testing',
    });
  });
});
