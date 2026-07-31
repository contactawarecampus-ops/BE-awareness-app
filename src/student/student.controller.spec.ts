import { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FIXTURE_IDS } from '../testing/fixtures';
import { StudentAssessmentService } from './student-assessment.service';
import { StudentController } from './student.controller';
import { StudentLessonsService } from './student-lessons.service';
import { StudentQuizService } from './student-quiz.service';
import { StudentResourcesService } from './student-resources.service';
import { StudentService } from './student.service';

describe('StudentController', () => {
  let controller: StudentController;
  const student = {
    getDashboard: jest.fn(),
    updatePreferences: jest.fn(),
    listCourses: jest.fn(),
    getProfile: jest.fn(),
    updateProfile: jest.fn(),
  };
  const lessons = {
    getLesson: jest.fn(),
    completeLesson: jest.fn(),
  };
  const quizzes = {
    getQuiz: jest.fn(),
    submitQuiz: jest.fn(),
  };
  const assessment = {
    getAssessment: jest.fn(),
    submitAssessment: jest.fn(),
    getCertificate: jest.fn(),
  };
  const resources = {
    listResources: jest.fn(),
    listFaq: jest.fn(),
    submitAsk: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentController],
      providers: [
        { provide: StudentService, useValue: student },
        { provide: StudentLessonsService, useValue: lessons },
        { provide: StudentQuizService, useValue: quizzes },
        { provide: StudentAssessmentService, useValue: assessment },
        { provide: StudentResourcesService, useValue: resources },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = {
            id: FIXTURE_IDS.student,
            email: 'student@democollege.edu',
            collegeId: FIXTURE_IDS.college,
          };
          return true;
        },
      })
      .compile();

    controller = module.get(StudentController);
  });

  it('delegates courses catalogue to StudentService', async () => {
    student.listCourses.mockResolvedValue({ courses: [] });
    await expect(
      controller.courses({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).resolves.toEqual({ courses: [] });
  });

  it('delegates dashboard to StudentService', async () => {
    student.getDashboard.mockResolvedValue({ progress: { overallPercent: 38 } });
    await expect(
      controller.dashboard({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).resolves.toEqual({ progress: { overallPercent: 38 } });
  });

  it('delegates preferences to StudentService', async () => {
    student.updatePreferences.mockResolvedValue({ language: 'kn' });
    await expect(
      controller.preferences(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        { language: 'kn' },
      ),
    ).resolves.toEqual({ language: 'kn' });
  });

  it('delegates getLesson to StudentLessonsService', async () => {
    lessons.getLesson.mockResolvedValue({ lesson: { id: 'm2-l3' } });
    await expect(
      controller.getLesson(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        'm2-l3',
      ),
    ).resolves.toEqual({ lesson: { id: 'm2-l3' } });
  });

  it('delegates completeLesson to StudentLessonsService', async () => {
    lessons.completeLesson.mockResolvedValue({ status: 'done' });
    await expect(
      controller.completeLesson(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        'm2-l3',
      ),
    ).resolves.toEqual({ status: 'done' });
  });

  it('delegates getQuiz to StudentQuizService', async () => {
    quizzes.getQuiz.mockResolvedValue({ questionCount: 5 });
    await expect(
      controller.getQuiz(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        'm2',
      ),
    ).resolves.toEqual({ questionCount: 5 });
  });

  it('delegates submitQuiz to StudentQuizService', async () => {
    quizzes.submitQuiz.mockResolvedValue({ score: '5 / 5' });
    await expect(
      controller.submitQuiz(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        'm2',
        { answers: [{ questionId: 'm2-q1', optionId: 'c' }] },
      ),
    ).resolves.toEqual({ score: '5 / 5' });
  });

  it('delegates getAssessment to StudentAssessmentService', async () => {
    assessment.getAssessment.mockResolvedValue({ questionCount: 20 });
    await expect(
      controller.getAssessment({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).resolves.toEqual({ questionCount: 20 });
  });

  it('delegates submitAssessment to StudentAssessmentService', async () => {
    assessment.submitAssessment.mockResolvedValue({ passed: true });
    await expect(
      controller.submitAssessment(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        { answers: [{ questionId: 'fa-q01', answer: false }] },
      ),
    ).resolves.toEqual({ passed: true });
  });

  it('delegates getCertificate to StudentAssessmentService', async () => {
    assessment.getCertificate.mockResolvedValue({ code: 'AC-2026-000001' });
    await expect(
      controller.getCertificate({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).resolves.toEqual({ code: 'AC-2026-000001' });
  });

  it('delegates listResources without student id', async () => {
    resources.listResources.mockResolvedValue({ resources: [] });
    await expect(controller.listResources()).resolves.toEqual({
      resources: [],
    });
  });

  it('delegates listFaq without student id', async () => {
    resources.listFaq.mockResolvedValue({ items: [] });
    await expect(controller.listFaq()).resolves.toEqual({ items: [] });
  });

  it('delegates submitAsk without passing student identity', async () => {
    resources.submitAsk.mockResolvedValue({ accepted: true });
    await expect(
      controller.submitAsk({
        question: 'Can you get HIV from sharing a water bottle?',
        category: 'HIV & testing',
      }),
    ).resolves.toEqual({ accepted: true });
    expect(resources.submitAsk).toHaveBeenCalledWith({
      question: 'Can you get HIV from sharing a water bottle?',
      category: 'HIV & testing',
    });
  });

  it('delegates getProfile and updateProfile', async () => {
    student.getProfile.mockResolvedValue({ emailEditable: false });
    student.updateProfile.mockResolvedValue({ firstName: 'Ananya' });

    await expect(
      controller.getProfile({
        id: FIXTURE_IDS.student,
        email: 'student@democollege.edu',
        collegeId: FIXTURE_IDS.college,
      }),
    ).resolves.toEqual({ emailEditable: false });

    await expect(
      controller.updateProfile(
        {
          id: FIXTURE_IDS.student,
          email: 'student@democollege.edu',
          collegeId: FIXTURE_IDS.college,
        },
        { firstName: 'Ananya', language: 'kn' },
      ),
    ).resolves.toEqual({ firstName: 'Ananya' });
  });
});
