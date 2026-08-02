import { collegeStudentStatusSql } from './college-students-sql';
import { computeCollegeStudentStatus } from './college-students.utils';

describe('collegeStudentStatusSql', () => {
  it('matches computeCollegeStudentStatus for the four outcomes', () => {
    const sql = collegeStudentStatusSql('4');
    expect(sql).toContain("'certified'");
    expect(sql).toContain("'completed'");
    expect(sql).toContain("'in_progress'");
    expect(sql).toContain("'not_started'");

    expect(
      computeCollegeStudentStatus({
        modulesDone: 0,
        modulesTotal: 4,
        hasInProgressModule: false,
        certified: true,
      }),
    ).toBe('certified');
    expect(
      computeCollegeStudentStatus({
        modulesDone: 4,
        modulesTotal: 4,
        hasInProgressModule: false,
        certified: false,
      }),
    ).toBe('completed');
    expect(
      computeCollegeStudentStatus({
        modulesDone: 1,
        modulesTotal: 4,
        hasInProgressModule: false,
        certified: false,
      }),
    ).toBe('in_progress');
    expect(
      computeCollegeStudentStatus({
        modulesDone: 0,
        modulesTotal: 4,
        hasInProgressModule: false,
        certified: false,
      }),
    ).toBe('not_started');
  });
});
