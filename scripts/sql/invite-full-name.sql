-- DEPRECATED: use scripts/sql/migrations/003_invite_full_name.sql
-- Prefer: npm run db:migrate
ALTER TABLE student_invitations
  ADD COLUMN IF NOT EXISTS "fullName" varchar(120) NULL;
