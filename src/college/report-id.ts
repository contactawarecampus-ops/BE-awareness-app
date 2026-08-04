/** Shared helpers for institutional outcome report IDs. */

export function academicYearLabel(iso: string): string {
  const date = new Date(iso);
  const year = date.getFullYear();
  const month = date.getMonth();
  const start = month >= 5 ? year : year - 1;
  const end = (start + 1) % 100;
  return `${start}–${String(end).padStart(2, '0')}`;
}

export function buildReportId(
  collegeId: string,
  courseSlug: string,
  iso: string,
): string {
  const year = new Date(iso).getFullYear();
  const seed = `${collegeId}:${courseSlug}:${year}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `AC-${year}-${String(hash % 10000).padStart(4, '0')}`;
}

export function parseReportId(
  raw: string,
): { year: number; suffix: string } | null {
  const m = /^AC-(\d{4})-(\d{4})$/i.exec(raw.trim());
  if (!m) return null;
  return { year: Number(m[1]), suffix: m[2] };
}

/** Catalogue programme family for awareness courses (matches sample report). */
export const DEFAULT_PROGRAMME_LABEL = 'Student Health & Wellbeing';
