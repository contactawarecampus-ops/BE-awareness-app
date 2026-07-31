import { ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppController } from '../../src/app.controller';
import { AppService } from '../../src/app.service';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { StudentAssessmentService } from '../../src/student/student-assessment.service';
import { StudentController } from '../../src/student/student.controller';
import { StudentLessonsService } from '../../src/student/student-lessons.service';
import { StudentQuizService } from '../../src/student/student-quiz.service';
import { StudentResourcesService } from '../../src/student/student-resources.service';
import { StudentService } from '../../src/student/student.service';
import { FIXTURE_IDS } from '../../src/testing/fixtures';

export type MilestoneMocks = {
  auth: {
    login: jest.Mock;
    me: jest.Mock;
    register: jest.Mock;
    resolveCollegeByEmail: jest.Mock;
    forgotPassword: jest.Mock;
    resetPassword: jest.Mock;
  };
  student: {
    getDashboard: jest.Mock;
    updatePreferences: jest.Mock;
    listCourses: jest.Mock;
    getProfile: jest.Mock;
    updateProfile: jest.Mock;
  };
  lessons: {
    getLesson: jest.Mock;
    completeLesson: jest.Mock;
  };
  quizzes: {
    getQuiz: jest.Mock;
    submitQuiz: jest.Mock;
  };
  assessment: {
    getAssessment: jest.Mock;
    submitAssessment: jest.Mock;
    getCertificate: jest.Mock;
  };
  resources: {
    listResources: jest.Mock;
    listFaq: jest.Mock;
    submitAsk: jest.Mock;
  };
  app: {
    getHello: jest.Mock;
    getHealth: jest.Mock;
  };
};

/**
 * HTTP contract app for auth + student routes.
 * Uses mocked domain services so e2e can run without Postgres.
 */
export async function createMilestoneTestApp(): Promise<{
  app: INestApplication;
  mocks: MilestoneMocks;
}> {
  const mocks: MilestoneMocks = {
    auth: {
      login: jest.fn(),
      me: jest.fn(),
      register: jest.fn(),
      resolveCollegeByEmail: jest.fn(),
      forgotPassword: jest.fn(),
      resetPassword: jest.fn(),
    },
    student: {
      getDashboard: jest.fn(),
      updatePreferences: jest.fn(),
      listCourses: jest.fn(),
      getProfile: jest.fn(),
      updateProfile: jest.fn(),
    },
    lessons: {
      getLesson: jest.fn(),
      completeLesson: jest.fn(),
    },
    quizzes: {
      getQuiz: jest.fn(),
      submitQuiz: jest.fn(),
    },
    assessment: {
      getAssessment: jest.fn(),
      submitAssessment: jest.fn(),
      getCertificate: jest.fn(),
    },
    resources: {
      listResources: jest.fn(),
      listFaq: jest.fn(),
      submitAsk: jest.fn(),
    },
    app: {
      getHello: jest.fn().mockReturnValue({
        message: 'AwareCampus API is running',
      }),
      getHealth: jest.fn().mockResolvedValue({
        status: 'ok',
        service: 'awarecampus-api',
        database: 'up',
        timestamp: new Date().toISOString(),
      }),
    },
  };

  const moduleFixture: TestingModule = await Test.createTestingModule({
    controllers: [AppController, AuthController, StudentController],
    providers: [
      { provide: AppService, useValue: mocks.app },
      { provide: AuthService, useValue: mocks.auth },
      { provide: StudentService, useValue: mocks.student },
      { provide: StudentLessonsService, useValue: mocks.lessons },
      { provide: StudentQuizService, useValue: mocks.quizzes },
      { provide: StudentAssessmentService, useValue: mocks.assessment },
      { provide: StudentResourcesService, useValue: mocks.resources },
    ],
  })
    .overrideGuard(JwtAuthGuard)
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
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        };
        return true;
      },
    })
    .compile();

  const app = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  return { app, mocks };
}
