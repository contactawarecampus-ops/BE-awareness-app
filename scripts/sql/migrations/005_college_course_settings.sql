-- Per-college programme enable/disable for student Hub visibility.
CREATE TABLE IF NOT EXISTS college_course_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "collegeId" uuid NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  "courseId" uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_college_course_settings UNIQUE ("collegeId", "courseId")
);

CREATE INDEX IF NOT EXISTS idx_college_course_settings_college
  ON college_course_settings ("collegeId");
