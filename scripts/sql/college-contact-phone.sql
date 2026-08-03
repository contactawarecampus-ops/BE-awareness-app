-- DEPRECATED: use scripts/sql/migrations/002_college_contact_phone.sql
-- Prefer: npm run db:migrate
ALTER TABLE colleges
  ADD COLUMN IF NOT EXISTS "contactPhone" varchar(32) NULL;
