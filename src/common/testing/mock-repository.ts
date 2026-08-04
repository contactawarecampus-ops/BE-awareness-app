import { Repository } from 'typeorm';

export type MockRepository<T extends object = object> = {
  [K in keyof Repository<T>]?: jest.Mock;
} & {
  find: jest.Mock;
  findOne: jest.Mock;
  save: jest.Mock;
  create: jest.Mock;
  delete: jest.Mock;
  exist: jest.Mock;
  count: jest.Mock;
  createQueryBuilder: jest.Mock;
  update: jest.Mock;
};

/** Lightweight TypeORM repository mock for unit / HTTP contract tests. */
export function createMockRepository<
  T extends object = object,
>(): MockRepository<T> {
  return {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn((entity: Partial<T>) => entity),
    delete: jest.fn(),
    exist: jest.fn(),
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
    update: jest.fn(),
  };
}
