-- Add college contact phone (registration form). Run when DB_SYNC=false.
ALTER TABLE colleges
  ADD COLUMN IF NOT EXISTS "contactPhone" varchar(32) NULL;
