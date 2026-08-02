/** Minimal in-memory cache for unit tests (Redis-swap compatible surface). */
export function createMockCache() {
  const store = new Map<string, unknown>();
  return {
    get: jest.fn(async <T>(key: string): Promise<T | undefined> => {
      return store.get(key) as T | undefined;
    }),
    set: jest.fn(async (key: string, value: unknown) => {
      store.set(key, value);
    }),
    del: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    store,
  };
}
