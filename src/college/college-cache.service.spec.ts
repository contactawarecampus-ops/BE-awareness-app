import { createMockCache } from '../common/testing/mock-cache';
import { CollegeCacheService } from './college-cache.service';

describe('CollegeCacheService', () => {
  const config = {
    get: (_key: string, fallback?: string | number) => fallback,
  };

  it('hashStudentsQuery is stable for key order', () => {
    const cache = createMockCache();
    const service = new CollegeCacheService(cache as never, config as never);
    const a = service.hashStudentsQuery({ page: 1, search: 'x', course: 'c' });
    const b = service.hashStudentsQuery({ course: 'c', search: 'x', page: 1 });
    expect(a).toBe(b);
  });

  it('invalidateCollege bumps generation so keys miss', async () => {
    const cache = createMockCache();
    const service = new CollegeCacheService(cache as never, config as never);

    let builds = 0;
    const first = await service.getOrSetOutcome('col-1', 'hiv', async () => {
      builds += 1;
      return { n: builds };
    });
    const cached = await service.getOrSetOutcome('col-1', 'hiv', async () => {
      builds += 1;
      return { n: builds };
    });
    expect(first).toEqual({ n: 1 });
    expect(cached).toEqual({ n: 1 });
    expect(builds).toBe(1);

    await service.invalidateCollege('col-1');
    const after = await service.getOrSetOutcome('col-1', 'hiv', async () => {
      builds += 1;
      return { n: builds };
    });
    expect(after).toEqual({ n: 2 });
    expect(builds).toBe(2);
  });
});
