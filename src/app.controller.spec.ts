import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: {
            getHello: () => ({ message: 'AwareCampus API is running' }),
            getHealth: async () => ({
              status: 'ok',
              service: 'awarecampus-api',
              database: 'up',
              timestamp: new Date().toISOString(),
            }),
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return running message', () => {
      expect(appController.getHello()).toEqual({
        message: 'AwareCampus API is running',
      });
    });
  });
});
