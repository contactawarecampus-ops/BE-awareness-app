import { INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Certificate } from '../src/entities/certificate.entity';
import { Course } from '../src/entities/course.entity';
import { Student } from '../src/entities/student.entity';
import { PublicCertificatesController } from '../src/public/public-certificates.controller';
import {
  buildCollege,
  buildCourse,
  buildStudent,
  FIXTURE_IDS,
} from '../src/testing/fixtures';

describe('Public certificate verify (e2e)', () => {
  let app: INestApplication<App>;
  const certificates = {
    findOne: jest.fn(),
  };
  const students = {
    findOne: jest.fn(),
  };
  const courses = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicCertificatesController],
      providers: [
        { provide: getRepositoryToken(Certificate), useValue: certificates },
        { provide: getRepositoryToken(Student), useValue: students },
        { provide: getRepositoryToken(Course), useValue: courses },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns 404 for malformed codes', async () => {
    await request(app.getHttpServer())
      .get('/api/public/certificates/not-a-code')
      .expect(404);
    expect(certificates.findOne).not.toHaveBeenCalled();
  });

  it('returns 404 when code is unknown', async () => {
    certificates.findOne.mockResolvedValue(null);

    await request(app.getHttpServer())
      .get('/api/public/certificates/AC-2026-999999')
      .expect(404);
  });

  it('verifies a genuine certificate without exposing score', async () => {
    certificates.findOne.mockResolvedValue({
      code: 'AC-2026-000001',
      studentId: FIXTURE_IDS.student,
      courseId: FIXTURE_IDS.course,
      modulesCompleted: 4,
      modulesTotal: 4,
      scorePercent: 85,
      issuedAt: new Date('2026-07-29'),
    });
    students.findOne.mockResolvedValue(
      buildStudent({ college: buildCollege() }),
    );
    courses.findOne.mockResolvedValue(buildCourse());

    const res = await request(app.getHttpServer())
      .get('/api/public/certificates/AC-2026-000001')
      .expect(200);

    expect(res.body).toEqual(
      expect.objectContaining({
        valid: true,
        code: 'AC-2026-000001',
        studentName: 'Ananya Rao',
        college: 'Demo College of Karnataka',
        course: 'HIV & Sexual Health Awareness',
        modulesLabel: '4 / 4',
        modulesCompleted: 4,
        modulesTotal: 4,
        completedOn: '29 July 2026',
      }),
    );
    expect(res.body.scorePercent).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('85');
  });

  it('is case-insensitive on code', async () => {
    certificates.findOne.mockImplementation(async ({ where }) => {
      if (where.code === 'AC-2026-000001') {
        return {
          code: 'AC-2026-000001',
          studentId: FIXTURE_IDS.student,
          courseId: FIXTURE_IDS.course,
          modulesCompleted: 4,
          modulesTotal: 4,
          issuedAt: new Date('2026-07-29'),
        };
      }
      throw new NotFoundException();
    });
    students.findOne.mockResolvedValue(
      buildStudent({ college: buildCollege() }),
    );
    courses.findOne.mockResolvedValue(buildCourse());

    await request(app.getHttpServer())
      .get('/api/public/certificates/ac-2026-000001')
      .expect(200);

    expect(certificates.findOne).toHaveBeenCalledWith({
      where: { code: 'AC-2026-000001' },
    });
  });
});
