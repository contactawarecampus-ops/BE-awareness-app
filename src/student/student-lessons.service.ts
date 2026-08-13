import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import {
  CachedLessonShell,
  StudentContentCacheService,
} from './student-content-cache.service';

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
    private readonly contentCache: StudentContentCacheService,
    private readonly courseAccess: CollegeCourseAccessService,
  ) {}

  /**
   * Lesson body/siblings come from content cache; lock/progress stay live.
   */
  async getLesson(studentId: string, lessonSlug: string) {
    const slug = this.assertSlug(lessonSlug);
    const shell = await this.contentCache.getOrSetLessonShell(slug, () =>
      this.loadLessonShell(slug),
    );
    if (!shell) {
      throw new NotFoundException('Lesson not found');
    }

    await this.assertEnrolled(studentId, shell.module.courseId);

    const siblingIds = shell.siblings.map((s) => s.id);
    const progressRows =
      siblingIds.length === 0
        ? []
        : await this.lessonProgress.find({
            where: {
              studentId,
              lessonId: In(siblingIds),
            },
            select: [
              'lessonId',
              'status',
              'progressPercent',
              'minutesRemaining',
            ],
          });
    const progressByLessonId = new Map(
      progressRows.map((row) => [row.lessonId, row]),
    );

    const ownProgress = progressByLessonId.get(shell.lesson.id);
    const status = ownProgress?.status ?? 'locked';
    if (status === 'locked') {
      throw new ForbiddenException('This lesson is locked');
    }

    const lessonNumber =
      shell.siblings.findIndex((s) => s.id === shell.lesson.id) + 1;
    const next = shell.siblings[lessonNumber] ?? null;
    const nextProgress = next ? progressByLessonId.get(next.id) : undefined;

    return {
      lesson: {
        id: shell.lesson.slug,
        title: shell.lesson.title,
        kind: shell.lesson.kind,
        minutes: shell.lesson.minutes,
        status,
        progressPercent: ownProgress?.progressPercent ?? 0,
        minutesRemaining:
          ownProgress?.minutesRemaining ?? shell.lesson.minutes,
        body: shell.lesson.body ?? [],
        callout: shell.lesson.callout
          ? { title: 'Worth remembering', body: shell.lesson.callout }
          : null,
        tryIt: shell.lesson.tryIt,
      },
      module: {
        id: shell.module.slug,
        number: shell.module.number,
        title: shell.module.title,
        reviewState: shell.module.reviewState,
        lessonsTotal: shell.siblings.length,
        lessonNumber,
        lessons: shell.siblings.map((s) => {
          const p = progressByLessonId.get(s.id);
          return {
            id: s.slug,
            title: s.title,
            kind: s.kind,
            minutes: s.minutes,
            status: p?.status ?? 'locked',
          };
        }),
      },
      nextLesson: next
        ? {
            id: next.slug,
            title: next.title,
            status: nextProgress?.status ?? 'locked',
          }
        : null,
      quizAvailable: false, // legacy field — module quizzes removed; final assessment only
    };
  }

  private async loadLessonShell(
    slug: string,
  ): Promise<CachedLessonShell | null> {
    const lesson = await this.lessons
      .createQueryBuilder('lesson')
      .innerJoinAndSelect('lesson.module', 'module')
      .innerJoin('module.course', 'course')
      .addSelect(['course.id', 'course.slug', 'course.title'])
      .where('lesson.slug = :slug', { slug })
      .getOne();

    if (!lesson) {
      return null;
    }

    const siblings = await this.lessons.find({
      where: { moduleId: lesson.moduleId },
      select: ['id', 'slug', 'title', 'kind', 'minutes', 'sortOrder'],
      order: { sortOrder: 'ASC' },
    });

    return {
      lesson: {
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        kind: lesson.kind,
        minutes: lesson.minutes,
        body: lesson.body ?? [],
        callout: lesson.callout,
        tryIt: lesson.tryIt,
      },
      module: {
        id: lesson.module.id,
        slug: lesson.module.slug,
        number: lesson.module.number,
        title: lesson.module.title,
        reviewState: lesson.module.reviewState,
        courseId: lesson.module.courseId,
      },
      siblings: siblings.map((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        kind: s.kind,
        minutes: s.minutes,
        sortOrder: s.sortOrder,
      })),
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

      const progress = await progressRepo.findOne({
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
    if (
      !normalized ||
      normalized.length > 64 ||
      !SLUG_PATTERN.test(normalized)
    ) {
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
    await this.courseAccess.assertLearningAllowed(studentId, courseId);
  }
}
