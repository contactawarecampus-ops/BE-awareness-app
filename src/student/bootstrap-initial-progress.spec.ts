import { QueryFailedError } from 'typeorm';
import { createMockRepository } from '../common/testing/mock-repository';
import { CourseModule } from '../entities/course-module.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { bootstrapInitialProgress } from './bootstrap-initial-progress';

describe('bootstrapInitialProgress', () => {
  const modules = createMockRepository<CourseModule>();
  const lessons = createMockRepository<Lesson>();
  const moduleProgress = createMockRepository<ModuleProgress>();
  const lessonProgress = createMockRepository<LessonProgress>();

  const repos = { modules, lessons, moduleProgress, lessonProgress };

  beforeEach(() => {
    jest.clearAllMocks();
    modules.findOne.mockResolvedValue({ id: 'mod-1' });
    moduleProgress.exist.mockResolvedValue(false);
    lessons.findOne.mockResolvedValue({ id: 'les-1', minutes: 8 });
    moduleProgress.create.mockImplementation((v) => v);
    lessonProgress.create.mockImplementation((v) => v);
    moduleProgress.save.mockResolvedValue({});
    lessonProgress.save.mockResolvedValue({});
  });

  it('creates module in_progress and first lesson current', async () => {
    await bootstrapInitialProgress(repos, 'stu-1', 'course-1');

    expect(moduleProgress.save).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: 'stu-1',
        moduleId: 'mod-1',
        status: 'in_progress',
        lessonsDone: 0,
      }),
    );
    expect(lessonProgress.save).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: 'stu-1',
        lessonId: 'les-1',
        status: 'current',
        progressPercent: 0,
        minutesRemaining: 8,
      }),
    );
  });

  it('is a no-op when module progress already exists', async () => {
    moduleProgress.exist.mockResolvedValue(true);

    await bootstrapInitialProgress(repos, 'stu-1', 'course-1');

    expect(moduleProgress.save).not.toHaveBeenCalled();
    expect(lessonProgress.save).not.toHaveBeenCalled();
  });

  it('swallows unique-violation races', async () => {
    const err = new QueryFailedError('INSERT', [], new Error('dup'));
    (err as QueryFailedError & { code: string }).code = '23505';
    moduleProgress.save.mockRejectedValue(err);

    await expect(
      bootstrapInitialProgress(repos, 'stu-1', 'course-1'),
    ).resolves.toBeUndefined();
  });
});
