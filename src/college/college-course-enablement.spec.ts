import {
  resolveCourseLocked,
  resolveCourseStartable,
  resolveCourseVisible,
} from './college-course-enablement';

describe('college course visibility / lock', () => {
  it('defaults HIV visible and unlocked', () => {
    expect(resolveCourseVisible('hiv-sexual-health', undefined)).toBe(true);
    expect(resolveCourseLocked('hiv-sexual-health', undefined)).toBe(false);
    expect(resolveCourseStartable('hiv-sexual-health', undefined)).toBe(true);
  });

  it('defaults other programmes hidden and unlocked', () => {
    expect(resolveCourseVisible('mental-health-wellbeing', undefined)).toBe(
      false,
    );
    expect(resolveCourseLocked('mental-health-wellbeing', undefined)).toBe(
      false,
    );
    expect(resolveCourseStartable('mental-health-wellbeing', undefined)).toBe(
      false,
    );
  });

  it('honours stored flags', () => {
    expect(
      resolveCourseVisible('hiv-sexual-health', {
        visible: false,
        locked: false,
      }),
    ).toBe(false);
    expect(
      resolveCourseLocked('mental-health-wellbeing', {
        visible: true,
        locked: true,
      }),
    ).toBe(true);
    expect(
      resolveCourseStartable('mental-health-wellbeing', {
        visible: true,
        locked: true,
      }),
    ).toBe(false);
    expect(
      resolveCourseStartable('mental-health-wellbeing', {
        visible: true,
        locked: false,
      }),
    ).toBe(true);
  });
});
