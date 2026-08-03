-- Student name from college CSV invite upload (locked on accept).
ALTER TABLE student_invitations
  ADD COLUMN IF NOT EXISTS "fullName" varchar(120) NULL;
