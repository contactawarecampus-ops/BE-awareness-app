import { buildStudentInitials } from '../common/utils/name.utils';
import {
  computeOverallPercent,
  isAssessmentUnlocked,
} from './dashboard.utils';

describe('dashboard.utils', () => {
  describe('computeOverallPercent', () => {
    it('gives each completed module an equal share of 90%', () => {
      expect(computeOverallPercent(0, 4)).toBe(0);
      expect(computeOverallPercent(1, 4)).toBe(23);
      expect(computeOverallPercent(2, 4)).toBe(45);
      expect(computeOverallPercent(3, 4)).toBe(68);
      expect(computeOverallPercent(4, 4)).toBe(90);
    });

    it('returns 0 when there are no modules', () => {
      expect(computeOverallPercent(0, 0)).toBe(0);
    });

    it('stays at 90% while certification is pending', () => {
      expect(computeOverallPercent(4, 4, false)).toBe(90);
    });

    it('returns 100% only after a pass or certificate', () => {
      expect(computeOverallPercent(4, 4, true)).toBe(100);
      expect(computeOverallPercent(0, 4, true)).toBe(100);
    });
  });

  describe('buildStudentInitials', () => {
    it('uses first letters of first and last name', () => {
      expect(buildStudentInitials('Ananya', 'Rao')).toBe('AR');
    });
  });

  describe('isAssessmentUnlocked', () => {
    it('requires every module complete', () => {
      expect(
        isAssessmentUnlocked(['complete', 'in_progress', 'locked']),
      ).toBe(false);
      expect(isAssessmentUnlocked(['complete', 'complete'])).toBe(true);
      expect(isAssessmentUnlocked([])).toBe(false);
    });
  });
});
