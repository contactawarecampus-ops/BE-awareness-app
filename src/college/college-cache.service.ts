import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Cache } from 'cache-manager';
import { createHash } from 'crypto';

/**
 * College console cache — in-memory today; swap CacheModule store to Redis later
 * without changing call sites (keys + TTLs stay the same).
 */
@Injectable()
export class CollegeCacheService {
  private readonly outcomeTtlMs: number;
  private readonly studentsTtlMs: number;
  private readonly dashboardTtlMs: number;
  private readonly filtersTtlMs: number;

  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    config: ConfigService,
  ) {
    this.outcomeTtlMs = Number(
      config.get('COLLEGE_CACHE_TTL_OUTCOME_MS', 60_000),
    );
    this.studentsTtlMs = Number(
      config.get('COLLEGE_CACHE_TTL_STUDENTS_MS', 30_000),
    );
    this.dashboardTtlMs = Number(
      config.get('COLLEGE_CACHE_TTL_DASHBOARD_MS', 60_000),
    );
    this.filtersTtlMs = Number(
      config.get('COLLEGE_CACHE_TTL_FILTERS_MS', 120_000),
    );
  }

  /** Bump generation so prior keys miss without scanning the store. */
  async invalidateCollege(collegeId: string): Promise<void> {
    const genKey = this.genKey(collegeId);
    const current = (await this.cache.get<number>(genKey)) ?? 0;
    await this.cache.set(genKey, current + 1, 0);
  }

  async getOrSetOutcome<T>(
    collegeId: string,
    courseSlug: string,
    factory: () => Promise<T>,
  ): Promise<T> {
    const key = await this.key(collegeId, `outcome:${courseSlug}`);
    return this.getOrSet(key, this.outcomeTtlMs, factory);
  }

  async getOrSetDashboard<T>(
    collegeId: string,
    courseSlug: string,
    factory: () => Promise<T>,
  ): Promise<T> {
    const key = await this.key(collegeId, `dashboard:${courseSlug}`);
    return this.getOrSet(key, this.dashboardTtlMs, factory);
  }

  async getOrSetStudents<T>(
    collegeId: string,
    queryHash: string,
    factory: () => Promise<T>,
  ): Promise<T> {
    const key = await this.key(collegeId, `students:${queryHash}`);
    return this.getOrSet(key, this.studentsTtlMs, factory);
  }

  async getOrSetFilters<T>(
    collegeId: string,
    courseId: string,
    factory: () => Promise<T>,
  ): Promise<T> {
    const key = await this.key(collegeId, `filters:${courseId}`);
    return this.getOrSet(key, this.filtersTtlMs, factory);
  }

  async getOrSetReportsIndex<T>(
    collegeId: string,
    factory: () => Promise<T>,
  ): Promise<T> {
    const key = await this.key(collegeId, 'reports-index');
    return this.getOrSet(key, this.outcomeTtlMs, factory);
  }

  async getOrSetReportDetail<T>(
    collegeId: string,
    courseSlug: string,
    factory: () => Promise<T>,
  ): Promise<T> {
    const key = await this.key(collegeId, `report:${courseSlug}`);
    return this.getOrSet(key, this.outcomeTtlMs, factory);
  }

  hashStudentsQuery(parts: Record<string, string | number | null | undefined>) {
    const normalized = Object.keys(parts)
      .sort()
      .map((k) => `${k}=${parts[k] ?? ''}`)
      .join('&');
    return createHash('sha1').update(normalized).digest('hex').slice(0, 16);
  }

  private genKey(collegeId: string) {
    return `college:${collegeId}:gen`;
  }

  private async key(collegeId: string, suffix: string) {
    const gen = (await this.cache.get<number>(this.genKey(collegeId))) ?? 0;
    return `college:${collegeId}:v${gen}:${suffix}`;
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
    await this.cache.set(key, value, ttlMs);
    return value;
  }
}
