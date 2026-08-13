import { resolveCourseEnabled } from './college-course-enablement';

describe('resolveCourseEnabled', () => {
  it('defaults HIV on and other programmes off when no setting exists', () => {
    expect(resolveCourseEnabled('hiv-sexual-health', undefined)).toBe(true);
    expect(resolveCourseEnabled('mental-health-wellbeing', undefined)).toBe(
      false,
    );
  });

  it('uses the explicit setting when present', () => {
    expect(
      resolveCourseEnabled('hiv-sexual-health', { enabled: false }),
    ).toBe(false);
    expect(
      resolveCourseEnabled('mental-health-wellbeing', { enabled: true }),
    ).toBe(true);
  });
});
