/** Minimal in-memory cache for unit tests (Redis-swap compatible surface). */
export function createMockCache() {
  const store = new Map<string, unknown>();
  return {
    get: jest.fn(<T>(key: string): Promise<T | undefined> => {
      return Promise.resolve(store.get(key) as T | undefined);
    }),
    set: jest.fn((key: string, value: unknown): Promise<void> => {
      store.set(key, value);
      return Promise.resolve();
    }),
    del: jest.fn((key: string): Promise<void> => {
      store.delete(key);
      return Promise.resolve();
    }),
    store,
  };
}
