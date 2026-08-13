import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';

export type CollegeCourseSettingFlags = {
  visible: boolean;
  locked: boolean;
};

/** Default Hub visibility when no college_course_settings row exists. */
export function isCourseVisibleByDefault(slug: string): boolean {
  return slug === HIV_COURSE_SLUG;
}

/** Default lock state when no row exists — never locked. */
export function isCourseLockedByDefault(_slug: string): boolean {
  return false;
}

export function resolveCourseVisible(
  slug: string,
  setting: Partial<CollegeCourseSettingFlags> | null | undefined,
): boolean {
  if (setting && typeof setting.visible === 'boolean') {
    return setting.visible;
  }
  return isCourseVisibleByDefault(slug);
}

export function resolveCourseLocked(
  slug: string,
  setting: Partial<CollegeCourseSettingFlags> | null | undefined,
): boolean {
  if (setting && typeof setting.locked === 'boolean') {
    return setting.locked;
  }
  return isCourseLockedByDefault(slug);
}

/** Students may auto-enroll / start only when visible and unlocked. */
export function resolveCourseStartable(
  slug: string,
  setting: Partial<CollegeCourseSettingFlags> | null | undefined,
): boolean {
  return (
    resolveCourseVisible(slug, setting) && !resolveCourseLocked(slug, setting)
  );
}
