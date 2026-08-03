-- College registration contact phone (ops follow-up).
ALTER TABLE colleges
  ADD COLUMN IF NOT EXISTS "contactPhone" varchar(32) NULL;
