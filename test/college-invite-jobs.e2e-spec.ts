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

describe('College invite upload jobs API (e2e)', () => {
  let app: INestApplication<App>;

  const invites = {
    uploadInvites: jest.fn(),
    createUploadJob: jest.fn(),
    getUploadJob: jest.fn(),
    getActiveUploadJob: jest.fn(),
    listInvitations: jest.fn(),
    resendInvitation: jest.fn(),
    acceptInviteAndAuthenticate: jest.fn(),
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
        { provide: CollegeInvitesService, useValue: invites },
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
        {
          provide: CollegeReportsService,
          useValue: {
            listProgrammes: jest.fn(),
            getProgrammeReport: jest.fn(),
          },
        },
        {
          provide: CollegeProgrammesService,
          useValue: {
            listProgrammes: jest.fn(),
            updateProgramme: jest.fn(),
          },
        },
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
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /invitations/jobs creates a job', async () => {
    invites.createUploadJob.mockResolvedValue({
      job: {
        id: 'job-1',
        status: 'queued',
        total: 2,
        processed: 0,
        summary: {
          invited: 0,
          alreadyMember: 0,
          linked: 0,
          conflict: 0,
          invalid: 0,
          resent: 0,
        },
        problemResults: [],
        problemCount: 0,
        errorMessage: null,
        createdAt: new Date().toISOString(),
        startedAt: null,
        finishedAt: null,
      },
    });

    await request(app.getHttpServer())
      .post('/api/college/invitations/jobs')
      .set('Authorization', 'Bearer test')
      .send({
        students: [
          {
            email: 'a@x.com',
            department: 'CS',
            year: '1',
            fullName: 'Ada Lovelace',
          },
          {
            email: 'b@x.com',
            department: 'CS',
            year: '2',
            fullName: 'Bob Builder',
          },
        ],
      })
      .expect(201)
      .expect(({ body }) => {
        expect(body.job.id).toBe('job-1');
        expect(body.job.total).toBe(2);
      });

    expect(invites.createUploadJob).toHaveBeenCalledWith(
      FIXTURE_IDS.college,
      expect.objectContaining({
        students: expect.any(Array),
      }),
    );
  });

  it('POST /invitations also uses createUploadJob (no sync bypass)', async () => {
    invites.createUploadJob.mockResolvedValue({
      job: {
        id: 'job-2',
        status: 'queued',
        total: 1,
        processed: 0,
        summary: {
          invited: 0,
          alreadyMember: 0,
          linked: 0,
          conflict: 0,
          invalid: 0,
          resent: 0,
        },
        problemResults: [],
        problemCount: 0,
        errorMessage: null,
        createdAt: new Date().toISOString(),
        startedAt: null,
        finishedAt: null,
      },
    });

    await request(app.getHttpServer())
      .post('/api/college/invitations')
      .set('Authorization', 'Bearer test')
      .send({
        students: [
          {
            email: 'c@x.com',
            department: 'Nursing',
            year: '3',
            fullName: 'Cathy Nurse',
          },
        ],
      })
      .expect(201);

    expect(invites.createUploadJob).toHaveBeenCalled();
    expect(invites.uploadInvites).not.toHaveBeenCalled();
  });

  it('rejects upload rows missing department/year/fullName', async () => {
    await request(app.getHttpServer())
      .post('/api/college/invitations/jobs')
      .set('Authorization', 'Bearer test')
      .send({
        students: [{ email: 'c@x.com' }],
      })
      .expect(400);

    expect(invites.createUploadJob).not.toHaveBeenCalled();
  });

  it('rejects upload rows missing fullName', async () => {
    await request(app.getHttpServer())
      .post('/api/college/invitations/jobs')
      .set('Authorization', 'Bearer test')
      .send({
        students: [{ email: 'c@x.com', department: 'CS', year: '1' }],
      })
      .expect(400);

    expect(invites.createUploadJob).not.toHaveBeenCalled();
  });

  it('GET /invitations/jobs/active returns null or job', async () => {
    invites.getActiveUploadJob.mockResolvedValue({ job: null });

    await request(app.getHttpServer())
      .get('/api/college/invitations/jobs/active')
      .set('Authorization', 'Bearer test')
      .expect(200)
      .expect(({ body }) => {
        expect(body.job).toBeNull();
      });
  });

  it('GET /invitations/jobs/:id polls progress', async () => {
    invites.getUploadJob.mockResolvedValue({
      job: {
        id: 'job-1',
        status: 'running',
        total: 100,
        processed: 40,
        summary: {
          invited: 40,
          alreadyMember: 0,
          linked: 0,
          conflict: 0,
          invalid: 0,
          resent: 0,
        },
        problemResults: [],
        problemCount: 0,
        errorMessage: null,
        createdAt: new Date().toISOString(),
        startedAt: new Date().toISOString(),
        finishedAt: null,
      },
    });

    await request(app.getHttpServer())
      .get('/api/college/invitations/jobs/job-1')
      .set('Authorization', 'Bearer test')
      .expect(200)
      .expect(({ body }) => {
        expect(body.job.processed).toBe(40);
        expect(body.job.status).toBe('running');
      });
  });

  it('requires auth for job endpoints', async () => {
    await request(app.getHttpServer())
      .post('/api/college/invitations/jobs')
      .send({
        students: [
          {
            email: 'a@x.com',
            department: 'CS',
            year: '1',
            fullName: 'Ada Lovelace',
          },
        ],
      })
      .expect(403);
  });
});
