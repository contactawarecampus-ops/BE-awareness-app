import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { FIXTURE_IDS } from '../src/testing/fixtures';
import {
  createMilestoneTestApp,
  MilestoneMocks,
} from './helpers/create-milestone-test-app';

describe('Student dashboard milestone API (e2e)', () => {
  let app: INestApplication<App>;
  let mocks: MilestoneMocks;

  const dashboardPayload = {
    student: {
      id: FIXTURE_IDS.student,
      firstName: 'Ananya',
      lastName: 'Rao',
      initials: 'AR',
      email: 'student@democollege.edu',
      department: 'B.Sc Nursing',
      year: 'Year 2',
    },
    college: {
      id: FIXTURE_IDS.college,
      name: 'Demo College of Karnataka',
      emailDomain: 'democollege.edu',
    },
    course: {
      id: FIXTURE_IDS.course,
      title: 'HIV & Sexual Health Awareness',
      estimatedMinutes: 45,
      passThresholdPercent: 70,
      certificateOnPass: true,
    },
    resume: {
      moduleId: 'm2',
      moduleNumber: 2,
      lessonId: 'm2-l3',
      lessonNumber: 3,
      lessonsTotal: 4,
      title: 'Why many STIs have no symptoms at all',
      progressPercent: 58,
      minutesRemaining: 4,
    },
    modules: [],
    assessment: {
      locked: true,
      unlocksAfter: 'all_modules',
      passThresholdPercent: 80,
      message: 'Final assessment unlocks after all lessons',
      detail:
        'Complete all lessons to unlock the final assessment. You need 80% to earn your certificate.',
    },
    progress: {
      overallPercent: 38,
      lessonsDone: 6,
      lessonsTotal: 16,
    },
    catalogue: {
      modules: 4,
      lessons: 16,
      estimatedMinutes: 45,
      certificateOnPass: true,
    },
  };

  beforeEach(async () => {
    ({ app, mocks } = await createMilestoneTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires bearer token', async () => {
    await request(app.getHttpServer())
      .get('/api/student/dashboard')
      .expect(403);
    expect(mocks.student.getDashboard).not.toHaveBeenCalled();
  });

  it('returns aggregate dashboard for authenticated student', async () => {
    mocks.student.getDashboard.mockResolvedValue(dashboardPayload);

    const res = await request(app.getHttpServer())
      .get('/api/student/dashboard')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(res.body.progress.overallPercent).toBe(38);
    expect(res.body.resume.lessonId).toBe('m2-l3');
    expect(res.body.assessment.locked).toBe(true);
    expect(res.body.catalogue.modules).toBe(4);
    expect(mocks.student.getDashboard).toHaveBeenCalledWith(
      FIXTURE_IDS.student,
    );
  });

  describe('PATCH /api/student/preferences', () => {
    it('requires bearer token', async () => {
      await request(app.getHttpServer())
        .patch('/api/student/preferences')
        .send({ language: 'en' })
        .expect(403);
    });

    it('updates onboarding preferences', async () => {
      mocks.student.updatePreferences.mockResolvedValue({
        id: FIXTURE_IDS.student,
        language: 'kn',
        privacyContractAccepted: true,
        onboardingCompleted: true,
      });

      const res = await request(app.getHttpServer())
        .patch('/api/student/preferences')
        .set('Authorization', 'Bearer test-token')
        .send({
          language: 'kn',
          department: 'B.Com',
          year: 'Year 1',
          privacyContractAccepted: true,
        })
        .expect(200);

      expect(res.body.onboardingCompleted).toBe(true);
      expect(mocks.student.updatePreferences).toHaveBeenCalledWith(
        FIXTURE_IDS.student,
        {
          language: 'kn',
          department: 'B.Com',
          year: 'Year 1',
          privacyContractAccepted: true,
        },
      );
    });
  });

  describe('GET /api/student/courses', () => {
    it('returns Awareness Hub course catalogue', async () => {
      mocks.student.listCourses.mockResolvedValue({
        courses: [
          {
            id: FIXTURE_IDS.course,
            slug: 'hiv-sexual-health',
            title: 'HIV & Sexual Health Awareness',
            status: 'available',
            lessonCount: 16,
            estimatedMinutes: 45,
            action: 'start_program',
            enrolled: true,
            isDefault: true,
          },
        ],
      });

      const res = await request(app.getHttpServer())
        .get('/api/student/courses')
        .set('Authorization', 'Bearer test-token')
        .expect(200);

      expect(res.body.courses[0].title).toBe('HIV & Sexual Health Awareness');
      expect(res.body.courses[0].action).toBe('start_program');
      expect(mocks.student.listCourses).toHaveBeenCalledWith(
        FIXTURE_IDS.student,
      );
    });
  });
});
