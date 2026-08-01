import {
  clampPageSize,
  computeCollegeStudentStatus,
} from './college-students.utils';

describe('college-students.utils', () => {
  describe('computeCollegeStudentStatus', () => {
    it('returns certified when a certificate or pass exists', () => {
      expect(
        computeCollegeStudentStatus({
          modulesDone: 0,
          modulesTotal: 4,
          hasInProgressModule: false,
          certified: true,
        }),
      ).toBe('certified');
    });

    it('returns completed when all modules are done without a pass', () => {
      expect(
        computeCollegeStudentStatus({
          modulesDone: 4,
          modulesTotal: 4,
          hasInProgressModule: false,
          certified: false,
        }),
      ).toBe('completed');
    });

    it('never returns completed when the course has zero modules', () => {
      expect(
        computeCollegeStudentStatus({
          modulesDone: 0,
          modulesTotal: 0,
          hasInProgressModule: false,
          certified: false,
        }),
      ).toBe('not_started');
    });

    it('prefers certified over completed when both apply', () => {
      expect(
        computeCollegeStudentStatus({
          modulesDone: 4,
          modulesTotal: 4,
          hasInProgressModule: false,
          certified: true,
        }),
      ).toBe('certified');
    });

    it('returns in_progress when some modules are underway', () => {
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
          hasInProgressModule: true,
          certified: false,
        }),
      ).toBe('in_progress');
    });

    it('returns not_started when enrolled with no progress', () => {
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

  describe('clampPageSize', () => {
    it('allows 10, 20, and 50 and defaults to 20', () => {
      expect(clampPageSize(10)).toBe(10);
      expect(clampPageSize(20)).toBe(20);
      expect(clampPageSize(50)).toBe(50);
      expect(clampPageSize(undefined)).toBe(20);
      expect(clampPageSize(99)).toBe(20);
    });
  });
});
