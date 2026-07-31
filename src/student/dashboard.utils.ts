import { buildStudentInitials } from '../common/utils/name.utils';

/** Pure helpers for dashboard progress — kept free of Nest DI for unit testing. */

export function computeOverallPercent(
  lessonsDone: number,
  lessonsTotal: number,
): number {
  if (lessonsTotal <= 0) {
    return 0;
  }
  return Math.round((lessonsDone / lessonsTotal) * 100);
}

export { buildStudentInitials };

export function isAssessmentUnlocked(
  moduleStatuses: Array<'locked' | 'in_progress' | 'complete'>,
): boolean {
  if (moduleStatuses.length === 0) {
    return false;
  }
  return moduleStatuses.every((status) => status === 'complete');
}
