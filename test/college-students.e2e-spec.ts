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

describe('College students roster API (e2e)', () => {
  let app: INestApplication<App>;
  const collegeStudents = {
    listStudents: jest.fn(),
  };
  const collegeAuth = {
    registerCollege: jest.fn(),
    login: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
    me: jest.fn(),
  };
  const invites = {
    uploadInvites: jest.fn(),
    createUploadJob: jest.fn(),
    getUploadJob: jest.fn(),
    getActiveUploadJob: jest.fn(),
    listInvitations: jest.fn(),
    resendInvitation: jest.fn(),
    acceptInviteAndAuthenticate: jest.fn(),
  };
  const collegeAnalytics = {
    getAnalytics: jest.fn(),
    getOutcomeSnapshot: jest.fn(),
  };
  const collegeDashboard = { getDashboard: jest.fn() };
  const collegeReports = {
    listProgrammes: jest.fn(),
    getProgrammeReport: jest.fn(),
  };
  const collegeProgrammes = {
    listProgrammes: jest.fn(),
    updateProgramme: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [CollegeController],
      providers: [
        { provide: CollegeAuthService, useValue: collegeAuth },
        { provide: CollegeInvitesService, useValue: invites },
        { provide: CollegeStudentsService, useValue: collegeStudents },
        { provide: CollegeAnalyticsService, useValue: collegeAnalytics },
        { provide: CollegeDashboardService, useValue: collegeDashboard },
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
          if (!header.startsWith('Bearer ')) {
            return false;
          }
          req.user = {
            id: 'staff-1',
            email: 'admin@democollege.edu',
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

  it('requires college bearer token', async () => {
    await request(app.getHttpServer()).get('/api/college/students').expect(403);
    expect(collegeStudents.listStudents).not.toHaveBeenCalled();
  });

  it('returns roster for authenticated staff with college scope', async () => {
    collegeStudents.listStudents.mockResolvedValue({
      students: [
        {
          id: 'st-1',
          firstName: 'Ananya',
          lastName: 'Rao',
          email: 'ananya@demo.edu',
          department: 'B.Sc Nursing',
          year: '2',
          modulesDone: 4,
          modulesTotal: 4,
          status: 'certified',
          certificateCode: 'AC-2026-000001',
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      filters: {
        courses: [],
        departments: [],
        years: [],
        statuses: ['not_started', 'in_progress', 'completed', 'certified'],
      },
      applied: {
        course: 'hiv-sexual-health',
        courseTitle: 'HIV & Sexual Health Awareness',
        search: null,
        department: null,
        year: null,
        status: null,
      },
    });

    const res = await request(app.getHttpServer())
      .get('/api/college/students')
      .query({ page: 1, pageSize: 20, status: 'certified' })
      .set('Authorization', 'Bearer staff-token')
      .expect(200);

    expect(res.body.students[0].status).toBe('certified');
    expect(collegeStudents.listStudents).toHaveBeenCalledWith(
      FIXTURE_IDS.college,
      expect.objectContaining({
        page: 1,
        pageSize: 20,
        status: 'certified',
      }),
    );
  });

  it('rejects invalid status and pageSize values', async () => {
    await request(app.getHttpServer())
      .get('/api/college/students')
      .query({ status: 'invited' })
      .set('Authorization', 'Bearer staff-token')
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/college/students')
      .query({ pageSize: 15 })
      .set('Authorization', 'Bearer staff-token')
      .expect(400);

    expect(collegeStudents.listStudents).not.toHaveBeenCalled();
  });

  it('rejects unknown query keys', async () => {
    await request(app.getHttpServer())
      .get('/api/college/students')
      .query({ hack: '1' })
      .set('Authorization', 'Bearer staff-token')
      .expect(400);
  });
});
