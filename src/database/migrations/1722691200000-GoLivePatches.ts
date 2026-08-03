import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Mirrors scripts/sql/migrations/001–004 for TypeORM CLI users.
 * Prefer `npm run db:migrate` which tracks versions in schema_migrations.
 */
export class GoLivePatches1722691200000 implements MigrationInterface {
  name = 'GoLivePatches1722691200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(`
      ALTER TABLE colleges
        ADD COLUMN IF NOT EXISTS "contactPhone" varchar(32) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE student_invitations
        ADD COLUMN IF NOT EXISTS "fullName" varchar(120) NULL
    `);

    await queryRunner.query(`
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
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_invite_upload_jobs_college
        ON invite_upload_jobs ("collegeId")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_invite_upload_jobs_college_status
        ON invite_upload_jobs ("collegeId", status)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS invite_upload_jobs_one_active_per_college
        ON invite_upload_jobs ("collegeId")
        WHERE status IN ('queued', 'running')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS invite_upload_jobs_one_active_per_college`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_invite_upload_jobs_college_status`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_invite_upload_jobs_college`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS invite_upload_jobs`);
    // Do not drop contactPhone / fullName — may contain production data.
  }
}
