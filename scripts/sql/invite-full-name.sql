-- Optional student name from college CSV invite upload.
-- Run on Supabase when DB_SYNC=false.
ALTER TABLE student_invitations
  ADD COLUMN IF NOT EXISTS "fullName" varchar(120) NULL;
