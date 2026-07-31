import { buildStudentInitials } from '../common/utils/name.utils';
import {
  computeOverallPercent,
  isAssessmentUnlocked,
} from './dashboard.utils';

describe('dashboard.utils', () => {
  describe('computeOverallPercent', () => {
    it('rounds half up from lessons ratio', () => {
      expect(computeOverallPercent(6, 16)).toBe(38);
    });

    it('returns 0 when there are no lessons', () => {
      expect(computeOverallPercent(0, 0)).toBe(0);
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
