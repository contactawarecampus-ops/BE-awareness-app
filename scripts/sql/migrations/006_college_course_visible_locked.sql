-- Split programme enablement into Visible (Hub) + Locked (learning access).
ALTER TABLE college_course_settings
  ADD COLUMN IF NOT EXISTS visible boolean NOT NULL DEFAULT false;

ALTER TABLE college_course_settings
  ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;

-- Preserve prior "enabled" meaning as Hub visibility; unlocked by default.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'college_course_settings'
      AND column_name = 'enabled'
  ) THEN
    UPDATE college_course_settings SET visible = enabled;
    ALTER TABLE college_course_settings DROP COLUMN enabled;
  END IF;
END $$;
