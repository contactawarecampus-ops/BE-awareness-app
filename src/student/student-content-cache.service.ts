import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';

export type CachedLessonSibling = {
  id: string;
  slug: string;
  title: string;
  kind: string;
  minutes: number;
  sortOrder: number;
};

/** Static lesson payload — no per-student fields. */
export type CachedLessonShell = {
  lesson: {
    id: string;
    slug: string;
    title: string;
    kind: string;
    minutes: number;
    body: unknown;
    callout: string | null;
    tryIt: unknown;
  };
  module: {
    id: string;
    slug: string;
    number: number;
    title: string;
    reviewState: string | null;
    courseId: string;
  };
  siblings: CachedLessonSibling[];
};

export type CachedCurriculumLesson = {
  id: string;
  slug: string;
  title: string;
  kind: string;
  minutes: number;
  sortOrder: number;
};

export type CachedCurriculumModule = {
  id: string;
  slug: string;
  number: number;
  title: string;
  description: string | null;
  minutes: number;
  reviewState: string | null;
  lessons: CachedCurriculumLesson[];
};

export type CachedCourseCurriculum = {
  courseId: string;
  modules: CachedCurriculumModule[];
  firstModuleId: string | null;
  firstLessonId: string | null;
};

/**
 * Student content cache — global/seeded payloads that do not vary by student.
 * In-memory today (same pattern as CollegeCacheService); swap store to Redis later.
 */
@Injectable()
export class StudentContentCacheService {
  private readonly resourcesTtlMs: number;
  private readonly faqTtlMs: number;
  private readonly lessonTtlMs: number;
  private readonly curriculumTtlMs: number;

  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    config: ConfigService,
  ) {
    this.resourcesTtlMs = Number(
      config.get('STUDENT_CACHE_TTL_RESOURCES_MS', 300_000),
    );
    this.faqTtlMs = Number(config.get('STUDENT_CACHE_TTL_FAQ_MS', 300_000));
    this.lessonTtlMs = Number(
      config.get('STUDENT_CACHE_TTL_LESSON_MS', 600_000),
    );
    this.curriculumTtlMs = Number(
      config.get('STUDENT_CACHE_TTL_CURRICULUM_MS', 600_000),
    );
  }

  /** Bump generation so prior content keys miss without scanning the store. */
  async invalidateContent(): Promise<void> {
    const current = (await this.cache.get<number>(this.genKey())) ?? 0;
    await this.cache.set(this.genKey(), current + 1, 0);
  }

  async getOrSetResources<T>(factory: () => Promise<T>): Promise<T> {
    const key = await this.key('resources');
    return this.getOrSet(key, this.resourcesTtlMs, factory);
  }

  async getOrSetFaq<T>(factory: () => Promise<T>): Promise<T> {
    const key = await this.key('faq');
    return this.getOrSet(key, this.faqTtlMs, factory);
  }

  async getOrSetLessonShell(
    slug: string,
    factory: () => Promise<CachedLessonShell | null>,
  ): Promise<CachedLessonShell | null> {
    const key = await this.key(`lesson:${slug}`);
    return this.getOrSet(key, this.lessonTtlMs, factory);
  }

  async getOrSetCourseCurriculum(
    courseId: string,
    factory: () => Promise<CachedCourseCurriculum>,
  ): Promise<CachedCourseCurriculum> {
    const key = await this.key(`curriculum:${courseId}`);
    return this.getOrSet(key, this.curriculumTtlMs, factory);
  }

  private genKey() {
    return 'student-content:gen';
  }

  private async key(suffix: string) {
    const gen = (await this.cache.get<number>(this.genKey())) ?? 0;
    return `student-content:v${gen}:${suffix}`;
  }

  private async getOrSet<T>(
    key: string,
    ttlMs: number,
    factory: () => Promise<T>,
  ): Promise<T> {
    const hit = await this.cache.get<T>(key);
    if (hit !== undefined && hit !== null) {
      return hit;
    }
    const value = await factory();
    // Do not cache null lesson misses — avoid poisoning after seed/fix
    if (value !== undefined && value !== null) {
      await this.cache.set(key, value, ttlMs);
    }
    return value;
  }
}
