import { QueryFailedError, Repository } from 'typeorm';
import { CourseModule } from '../entities/course-module.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    typeof (error as QueryFailedError & { code?: string }).code === 'string' &&
    (error as QueryFailedError & { code?: string }).code === '23505'
  );
}

export type ProgressBootstrapRepos = {
  modules: Repository<CourseModule>;
  lessons: Repository<Lesson>;
  moduleProgress: Repository<ModuleProgress>;
  lessonProgress: Repository<LessonProgress>;
};

/**
 * Idempotent unlock for a new enrollee:
 * module 1 → in_progress, first lesson → current.
 * Later lessons/modules are created as the student completes work.
 */
export async function bootstrapInitialProgress(
  repos: ProgressBootstrapRepos,
  studentId: string,
  courseId: string,
): Promise<void> {
  const firstModule = await repos.modules.findOne({
    where: { courseId },
    order: { number: 'ASC' },
    select: ['id'],
  });
  if (!firstModule) {
    return;
  }

  const alreadyStarted = await repos.moduleProgress.exist({
    where: { studentId, moduleId: firstModule.id },
  });
  if (alreadyStarted) {
    return;
  }

  const firstLesson = await repos.lessons.findOne({
    where: { moduleId: firstModule.id },
    order: { sortOrder: 'ASC' },
    select: ['id', 'minutes'],
  });
  if (!firstLesson) {
    return;
  }

  try {
    await repos.moduleProgress.save(
      repos.moduleProgress.create({
        studentId,
        moduleId: firstModule.id,
        status: 'in_progress',
        lessonsDone: 0,
        quizScore: null,
      }),
    );
    await repos.lessonProgress.save(
      repos.lessonProgress.create({
        studentId,
        lessonId: firstLesson.id,
        status: 'current',
        progressPercent: 0,
        minutesRemaining: firstLesson.minutes,
        completedAt: null,
      }),
    );
  } catch (error) {
    if (!isUniqueViolation(error)) {
      throw error;
    }
  }
}
