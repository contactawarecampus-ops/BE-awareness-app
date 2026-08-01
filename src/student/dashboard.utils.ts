import { buildStudentInitials } from '../common/utils/name.utils';

/** Pure helpers for dashboard progress — kept free of Nest DI for unit testing. */

/**
 * Module completion fills 90% of the bar (a module counts only when all of
 * its lessons are done). Passing the final assessment adds the remaining 10%.
 */
export function computeOverallPercent(
  modulesDone: number,
  modulesTotal: number,
  courseComplete = false,
): number {
  if (courseComplete) {
    return 100;
  }
  if (modulesTotal <= 0) {
    return 0;
  }
  return Math.round((modulesDone / modulesTotal) * 90);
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
