export type CollegeStudentStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'certified';

export const COLLEGE_STUDENT_STATUSES: CollegeStudentStatus[] = [
  'not_started',
  'in_progress',
  'completed',
  'certified',
];

/** Aggregate-only status for the college students roster. */
export function computeCollegeStudentStatus(input: {
  modulesDone: number;
  modulesTotal: number;
  hasInProgressModule: boolean;
  certified: boolean;
}): CollegeStudentStatus {
  if (input.certified) {
    return 'certified';
  }
  if (input.modulesTotal > 0 && input.modulesDone >= input.modulesTotal) {
    return 'completed';
  }
  if (input.modulesDone > 0 || input.hasInProgressModule) {
    return 'in_progress';
  }
  return 'not_started';
}

export function clampPageSize(value: number | undefined): 10 | 20 | 50 {
  if (value === 10 || value === 50) {
    return value;
  }
  return 20;
}
