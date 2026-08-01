import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import {
  LessonProgress,
  LessonProgressStatus,
} from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

@Injectable()
export class StudentLessonsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(CourseModule)
    private readonly modules: Repository<CourseModule>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
  ) {}

  /**
   * Single round-trip for lesson shell + sibling nav:
   * lesson (by unique slug) → module → course, then batched sibling + progress.
   */
  async getLesson(studentId: string, lessonSlug: string) {
    const slug = this.assertSlug(lessonSlug);

    const lesson = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoinAndSelect('lesson.module', 'module')
      .innerJoin('module.course', 'course')
      .addSelect(['course.id', 'course.slug', 'course.title'])
      .where('lesson.slug = :slug', { slug })
      .getOne();

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    await this.assertEnrolled(studentId, lesson.module.courseId);

    const siblings = await this.lessons.find({
      where: { moduleId: lesson.moduleId },
      select: ['id', 'slug', 'title', 'kind', 'minutes', 'sortOrder'],
      order: { sortOrder: 'ASC' },
    });

    const siblingIds = siblings.map((s) => s.id);
    const progressRows =
      siblingIds.length === 0
        ? []
        : await this.lessonProgress.find({
            where: {
              studentId,
              lessonId: In(siblingIds),
            },
            select: ['lessonId', 'status', 'progressPercent', 'minutesRemaining'],
          });
    const progressByLessonId = new Map(
      progressRows.map((row) => [row.lessonId, row]),
    );

    const ownProgress = progressByLessonId.get(lesson.id);
    const status = ownProgress?.status ?? 'locked';
    if (status === 'locked') {
      throw new ForbiddenException('This lesson is locked');
    }

    const lessonNumber =
      siblings.findIndex((s) => s.id === lesson.id) + 1;
    const next = siblings[lessonNumber] ?? null;
    const nextProgress = next ? progressByLessonId.get(next.id) : undefined;

    return {
      lesson: {
        id: lesson.slug,
        title: lesson.title,
        kind: lesson.kind,
        minutes: lesson.minutes,
        status,
        progressPercent: ownProgress?.progressPercent ?? 0,
        minutesRemaining:
          ownProgress?.minutesRemaining ?? lesson.minutes,
        body: lesson.body ?? [],
        callout: lesson.callout
          ? { title: 'Worth remembering', body: lesson.callout }
          : null,
        tryIt: lesson.tryIt,
      },
      module: {
        id: lesson.module.slug,
        number: lesson.module.number,
        title: lesson.module.title,
        reviewState: lesson.module.reviewState,
        lessonsTotal: siblings.length,
        lessonNumber,
        lessons: siblings.map((s) => {
          const p = progressByLessonId.get(s.id);
          return {
            id: s.slug,
            title: s.title,
            kind: s.kind,
            minutes: s.minutes,
            status: (p?.status ?? 'locked') as LessonProgressStatus,
          };
        }),
      },
      nextLesson: next
        ? {
            id: next.slug,
            title: next.title,
            status: (nextProgress?.status ?? 'locked') as LessonProgressStatus,
          }
        : null,
      quizAvailable: false, // legacy field — module quizzes removed; final assessment only
      };
  }

  /**
   * Idempotent complete inside a transaction — updates lesson + unlocks next,
   * and marks the module complete when all lessons are done (no module quiz).
   */
  async completeLesson(studentId: string, lessonSlug: string) {
    const slug = this.assertSlug(lessonSlug);

    return this.dataSource.transaction(async (manager) => {
      const lessonsRepo = manager.getRepository(Lesson);
      const progressRepo = manager.getRepository(LessonProgress);
      const moduleProgressRepo = manager.getRepository(ModuleProgress);
      const enrollmentsRepo = manager.getRepository(Enrollment);

      const lesson = await lessonsRepo
        .createQueryBuilder('lesson')
        .innerJoinAndSelect('lesson.module', 'module')
        .where('lesson.slug = :slug', { slug })
        .getOne();

      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }

      const enrolled = await enrollmentsRepo.exist({
        where: { studentId, courseId: lesson.module.courseId },
      });
      if (!enrolled) {
        // Same message as missing lesson — avoids confirming content exists
        throw new NotFoundException('Lesson not found');
      }

      let progress = await progressRepo.findOne({
        where: { studentId, lessonId: lesson.id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!progress || progress.status === 'locked') {
        throw new ForbiddenException('This lesson is locked');
      }

      const alreadyDone = progress.status === 'done';

      if (!alreadyDone) {
        progress.status = 'done';
        progress.progressPercent = 100;
        progress.minutesRemaining = 0;
        progress.completedAt = new Date();
        await progressRepo.save(progress);
      }

      const siblings = await lessonsRepo.find({
        where: { moduleId: lesson.moduleId },
        select: ['id', 'slug', 'title', 'sortOrder'],
        order: { sortOrder: 'ASC' },
      });

      const index = siblings.findIndex((s) => s.id === lesson.id);
      const next = siblings[index + 1] ?? null;

      if (next) {
        let nextProgress = await progressRepo.findOne({
          where: { studentId, lessonId: next.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!nextProgress) {
          nextProgress = progressRepo.create({
            studentId,
            lessonId: next.id,
            status: 'current',
            progressPercent: 0,
            minutesRemaining: null,
            completedAt: null,
          });
          await progressRepo.save(nextProgress);
        } else if (nextProgress.status === 'locked') {
          nextProgress.status = 'current';
          nextProgress.progressPercent = 0;
          await progressRepo.save(nextProgress);
        }
      }

      const lessonsDone = await progressRepo.count({
        where: {
          studentId,
          lessonId: In(siblings.map((s) => s.id)),
          status: 'done',
        },
      });

      let moduleProgress = await moduleProgressRepo.findOne({
        where: { studentId, moduleId: lesson.moduleId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!moduleProgress) {
        moduleProgress = moduleProgressRepo.create({
          studentId,
          moduleId: lesson.moduleId,
          status: 'in_progress',
          lessonsDone,
          quizScore: null,
        });
      } else {
        moduleProgress.lessonsDone = lessonsDone;
        if (moduleProgress.status === 'locked') {
          moduleProgress.status = 'in_progress';
        }
      }

      const lessonsComplete = lessonsDone >= siblings.length;
      let nextLessonDto: {
        id: string;
        title: string;
        status: 'current';
      } | null = next
        ? { id: next.slug, title: next.title, status: 'current' as const }
        : null;

      if (lessonsComplete) {
        moduleProgress.status = 'complete';
        await moduleProgressRepo.save(moduleProgress);

        if (!next) {
          const unlocked = await this.unlockNextModuleInTx(
            studentId,
            lesson.module,
            manager,
          );
          if (unlocked) {
            nextLessonDto = unlocked;
          }
        }
      } else {
        await moduleProgressRepo.save(moduleProgress);
      }

      return {
        lessonId: lesson.slug,
        status: 'done' as const,
        moduleId: lesson.module.slug,
        lessonsDone,
        lessonsTotal: siblings.length,
        moduleComplete: lessonsComplete,
        nextLesson: nextLessonDto,
        quizUnlocked: false, // legacy — module quizzes removed
      };
    });
  }

  /** After a module’s lessons are done, open the next module’s first lesson. */
  private async unlockNextModuleInTx(
    studentId: string,
    current: Pick<CourseModule, 'id' | 'number' | 'courseId'>,
    manager: EntityManager,
  ) {
    const modulesRepo = manager.getRepository(CourseModule);
    const lessonsRepo = manager.getRepository(Lesson);
    const lessonProgressRepo = manager.getRepository(LessonProgress);
    const moduleProgressRepo = manager.getRepository(ModuleProgress);

    const nextMod = await modulesRepo.findOne({
      where: { courseId: current.courseId, number: current.number + 1 },
      select: ['id', 'slug', 'number', 'title'],
    });
    if (!nextMod) {
      return null;
    }

    let nextProgress = await moduleProgressRepo.findOne({
      where: { studentId, moduleId: nextMod.id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!nextProgress) {
      nextProgress = moduleProgressRepo.create({
        studentId,
        moduleId: nextMod.id,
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
      where: { moduleId: nextMod.id },
      order: { sortOrder: 'ASC' },
      select: ['id', 'slug', 'title'],
    });
    if (!firstLesson) {
      return null;
    }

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

    return {
      id: firstLesson.slug,
      title: firstLesson.title,
      status: 'current' as const,
    };
  }

  private assertSlug(slug: string): string {
    const normalized = slug.trim();
    if (!normalized || normalized.length > 64 || !SLUG_PATTERN.test(normalized)) {
      throw new NotFoundException('Lesson not found');
    }
    return normalized;
  }

  /** Indexed unique (studentId, courseId) — EXISTS is cheapest enrollment check. */
  private async assertEnrolled(studentId: string, courseId: string) {
    const enrolled = await this.enrollments.exist({
      where: { studentId, courseId },
    });
    if (!enrolled) {
      // Do not reveal that the lesson exists to non-enrolled callers
      throw new NotFoundException('Lesson not found');
    }
  }
}
