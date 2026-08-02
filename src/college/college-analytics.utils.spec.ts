import {
  buildDepartmentCompletionRows,
  markLargestFunnelDrop,
  pctOfWhole,
} from './college-analytics.utils';

describe('college-analytics.utils', () => {
  describe('pctOfWhole', () => {
    it('returns 0 when whole is zero or negative', () => {
      expect(pctOfWhole(5, 0)).toBe(0);
      expect(pctOfWhole(5, -1)).toBe(0);
    });

    it('returns 0 when part is zero or negative', () => {
      expect(pctOfWhole(0, 100)).toBe(0);
      expect(pctOfWhole(-3, 100)).toBe(0);
    });

    it('caps at 100 when part exceeds whole', () => {
      expect(pctOfWhole(12, 10)).toBe(100);
    });

    it('rounds half-up for government-facing whole percents', () => {
      expect(pctOfWhole(1, 3)).toBe(33);
      expect(pctOfWhole(2, 3)).toBe(67);
      expect(pctOfWhole(1, 2)).toBe(50);
      expect(pctOfWhole(1, 8)).toBe(13);
      expect(pctOfWhole(50, 100)).toBe(50);
      expect(pctOfWhole(100, 100)).toBe(100);
    });
  });

  describe('markLargestFunnelDrop', () => {
    it('flags the step after the largest absolute drop', () => {
      const steps = markLargestFunnelDrop([
        { label: 'Enrolled', value: 100 },
        { label: 'Module 1', value: 90 },
        { label: 'Module 2', value: 80 },
        { label: 'Module 3', value: 50 },
        { label: 'Module 4', value: 48 },
        { label: 'Certified', value: 40 },
      ]);

      expect(steps.find((s) => s.warn)?.label).toBe('Module 3');
      expect(steps.filter((s) => s.warn)).toHaveLength(1);
    });

    it('marks nothing when values never drop', () => {
      const steps = markLargestFunnelDrop([
        { label: 'Enrolled', value: 10 },
        { label: 'Module 1', value: 10 },
      ]);
      expect(steps.every((s) => !s.warn)).toBe(true);
    });

    it('returns empty for empty input', () => {
      expect(markLargestFunnelDrop([])).toEqual([]);
    });
  });

  describe('buildDepartmentCompletionRows', () => {
    it('computes pct, sorts by completion, and warns the lowest', () => {
      const rows = buildDepartmentCompletionRows([
        { name: 'B.E', enrolled: 10, completed: 4 },
        { name: 'B.Sc Nursing', enrolled: 10, completed: 9 },
        { name: 'B.Com', enrolled: 5, completed: 3 },
        { name: 'Empty', enrolled: 0, completed: 0 },
      ]);

      expect(rows.map((r) => r.name)).toEqual([
        'B.Sc Nursing',
        'B.Com',
        'B.E',
      ]);
      expect(rows[0]).toEqual(
        expect.objectContaining({ pct: 90, warn: false }),
      );
      expect(rows.find((r) => r.name === 'B.E')?.warn).toBe(true);
    });

    it('does not warn when only one department exists', () => {
      const rows = buildDepartmentCompletionRows([
        { name: 'B.A', enrolled: 4, completed: 1 },
      ]);
      expect(rows[0].warn).toBe(false);
      expect(rows[0].pct).toBe(25);
    });

    it('clamps completed above enrolled before percent math', () => {
      const rows = buildDepartmentCompletionRows([
        { name: 'Odd', enrolled: 10, completed: 15 },
      ]);
      expect(rows[0].completed).toBe(10);
      expect(rows[0].pct).toBe(100);
    });
  });
});
