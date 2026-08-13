import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';

/** Default when no college_course_settings row exists. */
export function isCourseEnabledByDefault(slug: string): boolean {
  return slug === HIV_COURSE_SLUG;
}

export function resolveCourseEnabled(
  slug: string,
  setting: { enabled: boolean } | null | undefined,
): boolean {
  if (setting) return setting.enabled;
  return isCourseEnabledByDefault(slug);
}
