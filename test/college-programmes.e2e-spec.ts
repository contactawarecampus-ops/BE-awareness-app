import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { CollegeAuthService } from '../src/college/college-auth.service';
import { CollegeAnalyticsService } from '../src/college/college-analytics.service';
import { CollegeController } from '../src/college/college.controller';
import { CollegeDashboardService } from '../src/college/college-dashboard.service';
import { CollegeInvitesService } from '../src/college/college-invites.service';
import { CollegeProgrammesService } from '../src/college/college-programmes.service';
import { CollegeReportsService } from '../src/college/college-reports.service';
import { CollegeStudentsService } from '../src/college/college-students.service';
import { CollegeJwtAuthGuard } from '../src/college/guards/college-jwt-auth.guard';
import { FIXTURE_IDS } from '../src/testing/fixtures';

describe('College programmes Visible/Locked API (e2e)', () => {
  let app: INestApplication<App>;

  const collegeProgrammes = {
    listProgrammes: jest.fn(),
    updateProgramme: jest.fn(),
  };
  const collegeReports = {
    listProgrammes: jest.fn(),
    getProgrammeReport: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [CollegeController],
      providers: [
        {
          provide: CollegeAuthService,
          useValue: {
            registerCollege: jest.fn(),
            login: jest.fn(),
            forgotPassword: jest.fn(),
            resetPassword: jest.fn(),
            me: jest.fn(),
          },
        },
        {
          provide: CollegeInvitesService,
          useValue: {
            uploadInvites: jest.fn(),
            createUploadJob: jest.fn(),
            getUploadJob: jest.fn(),
            getActiveUploadJob: jest.fn(),
            listInvitations: jest.fn(),
            resendInvitation: jest.fn(),
            acceptInviteAndAuthenticate: jest.fn(),
          },
        },
        {
          provide: CollegeStudentsService,
          useValue: { listStudents: jest.fn() },
        },
        {
          provide: CollegeAnalyticsService,
          useValue: { getAnalytics: jest.fn() },
        },
        {
          provide: CollegeDashboardService,
          useValue: { getDashboard: jest.fn() },
        },
        { provide: CollegeReportsService, useValue: collegeReports },
        { provide: CollegeProgrammesService, useValue: collegeProgrammes },
      ],
    })
      .overrideGuard(CollegeJwtAuthGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp: () => {
            getRequest: () => {
              user?: unknown;
              headers: Record<string, string>;
            };
          };
        }) => {
          const req = context.switchToHttp().getRequest();
          const header = req.headers.authorization ?? '';
          if (!header.startsWith('Bearer ')) return false;
          req.user = {
            id: 'staff-1',
            email: 'dean@democollege.edu',
            collegeId: FIXTURE_IDS.college,
            role: 'college_staff',
          };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/college/programmes requires auth', async () => {
    await request(app.getHttpServer())
      .get('/api/college/programmes')
      .expect(403);
  });

  it('GET /api/college/programmes returns Visible/Locked settings', async () => {
    collegeProgrammes.listProgrammes.mockResolvedValue({
      college: { id: FIXTURE_IDS.college, name: 'Demo College' },
      programmes: [
        {
          id: FIXTURE_IDS.course,
          slug: 'hiv-sexual-health',
          title: 'HIV & Sexual Health Awareness',
          status: 'available',
          visible: true,
          locked: false,
          enrolledStudentCount: 2,
          estimatedMinutes: 45,
          lessonCount: 16,
        },
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/api/college/programmes')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(res.body.programmes[0]).toEqual(
      expect.objectContaining({
        slug: 'hiv-sexual-health',
        visible: true,
        locked: false,
        enrolledStudentCount: 2,
      }),
    );
    expect(collegeProgrammes.listProgrammes).toHaveBeenCalledWith(
      FIXTURE_IDS.college,
    );
  });

  it('PATCH /api/college/programmes/:slug updates Visible/Locked', async () => {
    collegeProgrammes.updateProgramme.mockResolvedValue({
      id: FIXTURE_IDS.course,
      slug: 'hiv-sexual-health',
      title: 'HIV & Sexual Health Awareness',
      status: 'available',
      visible: true,
      locked: true,
      enrolledStudentCount: 2,
      estimatedMinutes: 45,
      lessonCount: 16,
    });

    const res = await request(app.getHttpServer())
      .patch('/api/college/programmes/hiv-sexual-health')
      .set('Authorization', 'Bearer test-token')
      .send({ locked: true, confirmBlockEnrolled: true })
      .expect(200);

    expect(res.body.locked).toBe(true);
    expect(collegeProgrammes.updateProgramme).toHaveBeenCalledWith(
      FIXTURE_IDS.college,
      'hiv-sexual-health',
      expect.objectContaining({
        locked: true,
        confirmBlockEnrolled: true,
      }),
    );
  });

  it('PATCH rejects unknown fields (legacy enabled)', async () => {
    await request(app.getHttpServer())
      .patch('/api/college/programmes/hiv-sexual-health')
      .set('Authorization', 'Bearer test-token')
      .send({ enabled: true })
      .expect(400);

    expect(collegeProgrammes.updateProgramme).not.toHaveBeenCalled();
  });

  it('GET /api/college/reports still lists programmes independently', async () => {
    collegeReports.listProgrammes.mockResolvedValue({
      college: { id: FIXTURE_IDS.college, name: 'Demo College' },
      programmes: [
        {
          id: FIXTURE_IDS.course,
          slug: 'hiv-sexual-health',
          title: 'HIV & Sexual Health Awareness',
          status: 'available',
          reportReady: true,
        },
      ],
    });

    const res = await request(app.getHttpServer())
      .get('/api/college/reports')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(res.body.programmes).toHaveLength(1);
    expect(collegeReports.listProgrammes).toHaveBeenCalledWith(
      FIXTURE_IDS.college,
    );
  });
});
