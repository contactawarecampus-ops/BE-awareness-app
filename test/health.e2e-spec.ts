import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api returns running message', async () => {
    const res = await request(app.getHttpServer()).get('/api').expect(200);
    expect(res.body).toEqual({ message: 'AwareCampus API is running' });
    expect(mocks.app.getHello).toHaveBeenCalled();
  });

  it('GET /api/health returns service health payload', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        service: 'awarecampus-api',
        database: 'up',
      }),
    );
  });
});
