-- Invite upload jobs (async CSV processing, one active job per college).
-- Run on Railway/Postgres when DB_SYNC=false.

CREATE TABLE IF NOT EXISTS invite_upload_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "collegeId" uuid NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  status varchar(20) NOT NULL,
  total int NOT NULL,
  processed int NOT NULL DEFAULT 0,
  summary jsonb NOT NULL,
  students jsonb NULL,
  results jsonb NOT NULL DEFAULT '[]'::jsonb,
  "errorMessage" text NULL,
  "startedAt" timestamptz NULL,
  "finishedAt" timestamptz NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invite_upload_jobs_college
  ON invite_upload_jobs ("collegeId");

CREATE INDEX IF NOT EXISTS idx_invite_upload_jobs_college_status
  ON invite_upload_jobs ("collegeId", status);

-- Enforce one active upload job per college (survives pooler / multi-request races).
CREATE UNIQUE INDEX IF NOT EXISTS invite_upload_jobs_one_active_per_college
  ON invite_upload_jobs ("collegeId")
  WHERE status IN ('queued', 'running');
