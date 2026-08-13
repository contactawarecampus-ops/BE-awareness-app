import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { QuizQuestion } from '../entities/quiz-question.entity';
import { SubmitQuizDto } from './dto/submit-quiz.dto';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

@Injectable()
export class StudentQuizService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(CourseModule)
    private readonly modules: Repository<CourseModule>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
    @InjectRepository(QuizQuestion)
    private readonly questions: Repository<QuizQuestion>,
    private readonly courseAccess: CollegeCourseAccessService,
  ) {}

  /**
   * Returns quiz prompts + options only — never correctOptionId.
   * Unlocked when every lesson in the module is done.
   */
  async getQuiz(studentId: string, moduleSlug: string) {
    const slug = this.assertSlug(moduleSlug);
    const module = await this.loadModule(slug);
    await this.assertEnrolled(studentId, module.courseId);
    await this.assertLessonsComplete(studentId, module.id);

    const rows = await this.questions.find({
      where: { moduleId: module.id },
      select: ['slug', 'sortOrder', 'prompt', 'options'],
      order: { sortOrder: 'ASC' },
    });

    if (rows.length === 0) {
      throw new NotFoundException('Quiz not found');
    }

    const progress = await this.moduleProgress.findOne({
      where: { studentId, moduleId: module.id },
      select: ['quizScore', 'status'],
    });

    return {
      module: {
        id: module.slug,
        number: module.number,
        title: module.title,
      },
      questionCount: rows.length,
      previousScore: progress?.quizScore ?? null,
      questions: rows.map((q) => ({
        id: q.slug,
        prompt: q.prompt,
        options: q.options,
      })),
    };
  }

  /**
   * Grades answers server-side, stores only aggregate score (privacy),
   * marks the module complete, and unlocks the next module’s first lesson.
   */
  async submitQuiz(studentId: string, moduleSlug: string, dto: SubmitQuizDto) {
    const slug = this.assertSlug(moduleSlug);

    return this.dataSource.transaction(async (manager) => {
      const modulesRepo = manager.getRepository(CourseModule);
      const enrollmentsRepo = manager.getRepository(Enrollment);
      const lessonsRepo = manager.getRepository(Lesson);
      const lessonProgressRepo = manager.getRepository(LessonProgress);
      const moduleProgressRepo = manager.getRepository(ModuleProgress);
      const questionsRepo = manager.getRepository(QuizQuestion);

      const module = await modulesRepo.findOne({
        where: { slug },
        select: ['id', 'slug', 'number', 'title', 'courseId'],
      });
      if (!module) {
        throw new NotFoundException('Quiz not found');
      }

      const enrolled = await enrollmentsRepo.exist({
        where: { studentId, courseId: module.courseId },
      });
      if (!enrolled) {
        throw new NotFoundException('Quiz not found');
      }

      const lessonRows = await lessonsRepo.find({
        where: { moduleId: module.id },
        select: ['id'],
      });
      if (lessonRows.length === 0) {
        throw new NotFoundException('Quiz not found');
      }

      const lessonsDone = await lessonProgressRepo.count({
        where: {
          studentId,
          lessonId: In(lessonRows.map((l) => l.id)),
          status: 'done',
        },
      });
      if (lessonsDone < lessonRows.length) {
        throw new ForbiddenException(
          'Complete all lessons in this module before taking the quiz',
        );
      }

      const bank = await questionsRepo.find({
        where: { moduleId: module.id },
        order: { sortOrder: 'ASC' },
      });
      if (bank.length === 0) {
        throw new NotFoundException('Quiz not found');
      }

      const answerByQuestion = new Map<string, string>();
      for (const answer of dto.answers) {
        const qid = answer.questionId.trim();
        const oid = answer.optionId.trim().toLowerCase();
        if (answerByQuestion.has(qid)) {
          throw new BadRequestException('Duplicate answer for a question');
        }
        answerByQuestion.set(qid, oid);
      }

      if (answerByQuestion.size !== bank.length) {
        throw new BadRequestException(
          'Submit exactly one answer for each question',
        );
      }

      const results: {
        questionId: string;
        correct: boolean;
        selectedOptionId: string;
        correctOptionId: string;
        notQuite: string | null;
      }[] = [];

      let correctCount = 0;
      for (const question of bank) {
        const selected = answerByQuestion.get(question.slug);
        if (selected === undefined) {
          throw new BadRequestException(
            'Submit exactly one answer for each question',
          );
        }

        const validIds = new Set(
          question.options.map((o) => o.id.toLowerCase()),
        );
        if (!validIds.has(selected)) {
          throw new BadRequestException('Invalid option for a question');
        }

        const isCorrect = selected === question.correctOptionId.toLowerCase();
        if (isCorrect) {
          correctCount += 1;
        }

        results.push({
          questionId: question.slug,
          correct: isCorrect,
          selectedOptionId: selected,
          correctOptionId: question.correctOptionId,
          notQuite: isCorrect ? null : question.notQuite,
        });
      }

      const scoreLabel = `${correctCount} / ${bank.length}`;

      let progress = await moduleProgressRepo.findOne({
        where: { studentId, moduleId: module.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!progress) {
        progress = moduleProgressRepo.create({
          studentId,
          moduleId: module.id,
          status: 'complete',
          lessonsDone: lessonRows.length,
          quizScore: scoreLabel,
        });
      } else {
        progress.status = 'complete';
        progress.lessonsDone = lessonRows.length;
        progress.quizScore = scoreLabel;
      }
      await moduleProgressRepo.save(progress);

      const nextModule = await this.unlockNextModule(
        studentId,
        module,
        modulesRepo,
        lessonsRepo,
        lessonProgressRepo,
        moduleProgressRepo,
      );

      return {
        moduleId: module.slug,
        score: scoreLabel,
        correctCount,
        total: bank.length,
        percent: Math.round((correctCount / bank.length) * 100),
        results,
        nextModule,
      };
    });
  }

  private async unlockNextModule(
    studentId: string,
    current: Pick<CourseModule, 'id' | 'number' | 'courseId'>,
    modulesRepo: Repository<CourseModule>,
    lessonsRepo: Repository<Lesson>,
    lessonProgressRepo: Repository<LessonProgress>,
    moduleProgressRepo: Repository<ModuleProgress>,
  ) {
    const next = await modulesRepo.findOne({
      where: { courseId: current.courseId, number: current.number + 1 },
      select: ['id', 'slug', 'number', 'title'],
    });
    if (!next) {
      return null;
    }

    let nextProgress = await moduleProgressRepo.findOne({
      where: { studentId, moduleId: next.id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!nextProgress) {
      nextProgress = moduleProgressRepo.create({
        studentId,
        moduleId: next.id,
        status: 'in_progress',
        lessonsDone: 0,
        quizScore: null,
      });
      await moduleProgressRepo.save(nextProgress);
    } else if (nextProgress.status === 'locked') {
      nextProgress.status = 'in_progress';
      await moduleProgressRepo.save(nextProgress);
    }

    const firstLesson = await lessonsRepo.findOne({
      where: { moduleId: next.id },
      order: { sortOrder: 'ASC' },
      select: ['id', 'slug', 'title'],
    });
    if (firstLesson) {
      let lp = await lessonProgressRepo.findOne({
        where: { studentId, lessonId: firstLesson.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lp) {
        lp = lessonProgressRepo.create({
          studentId,
          lessonId: firstLesson.id,
          status: 'current',
          progressPercent: 0,
          minutesRemaining: null,
          completedAt: null,
        });
        await lessonProgressRepo.save(lp);
      } else if (lp.status === 'locked') {
        lp.status = 'current';
        lp.progressPercent = 0;
        await lessonProgressRepo.save(lp);
      }
    }

    return {
      id: next.slug,
      number: next.number,
      title: next.title,
      firstLesson: firstLesson
        ? { id: firstLesson.slug, title: firstLesson.title }
        : null,
    };
  }

  private async loadModule(slug: string) {
    const module = await this.modules.findOne({
      where: { slug },
      select: ['id', 'slug', 'number', 'title', 'courseId'],
    });
    if (!module) {
      throw new NotFoundException('Quiz not found');
    }
    return module;
  }

  private async assertLessonsComplete(studentId: string, moduleId: string) {
    const lessonRows = await this.lessons.find({
      where: { moduleId },
      select: ['id'],
    });
    if (lessonRows.length === 0) {
      throw new NotFoundException('Quiz not found');
    }

    const lessonsDone = await this.lessonProgress.count({
      where: {
        studentId,
        lessonId: In(lessonRows.map((l) => l.id)),
        status: 'done',
      },
    });
    if (lessonsDone < lessonRows.length) {
      throw new ForbiddenException(
        'Complete all lessons in this module before taking the quiz',
      );
    }
  }

  private assertSlug(slug: string): string {
    const normalized = slug.trim();
    if (
      !normalized ||
      normalized.length > 64 ||
      !SLUG_PATTERN.test(normalized)
    ) {
      throw new NotFoundException('Quiz not found');
    }
    return normalized;
  }

  private async assertEnrolled(studentId: string, courseId: string) {
    const enrolled = await this.enrollments.exist({
      where: { studentId, courseId },
    });
    if (!enrolled) {
      throw new NotFoundException('Quiz not found');
    }
    await this.courseAccess.assertLearningAllowed(studentId, courseId);
  }
}
