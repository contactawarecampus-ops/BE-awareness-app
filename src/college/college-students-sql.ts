import type { CollegeStudentStatus } from './college-students.utils';

/** Postgres CASE for roster status — must match computeCollegeStudentStatus(). */
export function collegeStudentStatusSql(modulesTotalParam = ':modulesTotal') {
  return `
    CASE
      WHEN cert.id IS NOT NULL OR pass.id IS NOT NULL THEN 'certified'
      WHEN ${modulesTotalParam} > 0
        AND COALESCE(prog.modules_done, 0) >= ${modulesTotalParam}
        THEN 'completed'
      WHEN COALESCE(prog.modules_done, 0) > 0
        OR COALESCE(prog.has_in_progress, false) = true
        THEN 'in_progress'
      ELSE 'not_started'
    END
  `
    .replace(/\s+/g, ' ')
    .trim();
}

export type RosterRawRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string | null;
  year: string | null;
  modulesDone: string | number;
  status: CollegeStudentStatus;
  certificateCode: string | null;
};
