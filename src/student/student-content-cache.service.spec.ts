import { ConfigService } from '@nestjs/config';
import { StudentContentCacheService } from './student-content-cache.service';

describe('StudentContentCacheService', () => {
  function mockCache() {
    const store = new Map<string, unknown>();
    return {
      get: jest.fn(async (key: string) => store.get(key)),
      set: jest.fn(async (key: string, value: unknown) => {
        store.set(key, value);
      }),
      _store: store,
    };
  }

  function config(overrides: Record<string, string> = {}) {
    return {
      get: (key: string, fallback?: string) =>
        overrides[key] ?? fallback ?? undefined,
    } as ConfigService;
  }

  it('caches resources on first miss and returns hit on second call', async () => {
    const cache = mockCache();
    const service = new StudentContentCacheService(cache as never, config());
    const factory = jest
      .fn()
      .mockResolvedValueOnce({ resources: [{ id: 'a' }] })
      .mockResolvedValueOnce({ resources: [{ id: 'should-not-use' }] });

    const first = await service.getOrSetResources(factory);
    const second = await service.getOrSetResources(factory);

    expect(first).toEqual({ resources: [{ id: 'a' }] });
    expect(second).toEqual({ resources: [{ id: 'a' }] });
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('invalidateContent bumps generation so keys miss', async () => {
    const cache = mockCache();
    const service = new StudentContentCacheService(cache as never, config());
    const factory = jest
      .fn()
      .mockResolvedValueOnce({ items: [1] })
      .mockResolvedValueOnce({ items: [2] });

    await service.getOrSetFaq(factory);
    await service.invalidateContent();
    const next = await service.getOrSetFaq(factory);

    expect(next).toEqual({ items: [2] });
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('caches lesson shells and does not poison cache with null misses', async () => {
    const cache = mockCache();
    const service = new StudentContentCacheService(cache as never, config());
    const miss = jest.fn().mockResolvedValue(null);
    const hitFactory = jest
      .fn()
      .mockResolvedValueOnce({
        lesson: { id: '1', slug: 'm1-l1' },
        module: { courseId: 'c1' },
        siblings: [],
      })
      .mockResolvedValueOnce({
        lesson: { id: '1', slug: 'should-not-use' },
        module: { courseId: 'c1' },
        siblings: [],
      });

    expect(await service.getOrSetLessonShell('missing', miss)).toBeNull();
    expect(cache.set).not.toHaveBeenCalled();

    const first = await service.getOrSetLessonShell('m1-l1', hitFactory);
    const second = await service.getOrSetLessonShell('m1-l1', hitFactory);
    expect(first?.lesson.slug).toBe('m1-l1');
    expect(second?.lesson.slug).toBe('m1-l1');
    expect(hitFactory).toHaveBeenCalledTimes(1);
  });

  it('caches course curriculum by course id', async () => {
    const cache = mockCache();
    const service = new StudentContentCacheService(cache as never, config());
    const factory = jest
      .fn()
      .mockResolvedValueOnce({
        courseId: 'c1',
        modules: [],
        firstModuleId: null,
        firstLessonId: null,
      })
      .mockResolvedValueOnce({
        courseId: 'c1',
        modules: [{ id: 'm' }],
        firstModuleId: 'm',
        firstLessonId: null,
      });

    const first = await service.getOrSetCourseCurriculum('c1', factory);
    const second = await service.getOrSetCourseCurriculum('c1', factory);
    expect(first.modules).toEqual([]);
    expect(second.modules).toEqual([]);
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
