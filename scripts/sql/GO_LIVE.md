# Go-live database checklist (AwareCampus API)

Schema is **not** auto-migrated in production. `DB_SYNC` must stay `false`.
Use the SQL pack + verify scripts below.

## Railway / production env

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DB_SYNC` | `false` |
| `SEED_ON_BOOT` | `false` |
| `JWT_SECRET` | long random secret |
| `CORS_ORIGIN` | live frontend origin(s) |
| `APP_URL` | `https://www.awarecampus.com` |
| `INVITE_EMAIL_MODE` | `send` (when ready) |

Boot refuses to start if `NODE_ENV=production` and `DB_SYNC=true`.

## One-time / deploy schema steps

From `BE-Hiv-awareness-app` with `.env` (or Railway env) pointing at the target DB:

```bash
# 1. Apply idempotent SQL migrations (safe to re-run)
npm run db:migrate

# 2. Verify tables / columns / critical indexes
npm run db:verify
```

Migrations live in `scripts/sql/migrations/` and are recorded in `schema_migrations`.

| File | What it does |
|---|---|
| `001_extensions.sql` | `pgcrypto` / `uuid-ossp` |
| `002_college_contact_phone.sql` | `colleges.contactPhone` |
| `003_invite_full_name.sql` | `student_invitations.fullName` |
| `004_invite_upload_jobs.sql` | invite jobs table + one-active-job index |

## Greenfield (empty) database

The SQL pack only adds **deltas**. An empty DB still needs a full schema first:

1. Restore a schema-only dump from a known-good synced DB, **or**
2. One-time non-production boot with `DB_SYNC=true` against the empty DB, then set `DB_SYNC=false` forever and run `npm run db:migrate` + `npm run db:verify`.

Do **not** run `npm run seed` on production unless you intentionally want demo accounts.

## Optional TypeORM CLI

```bash
npx typeorm-ts-node-commonjs migration:run -d src/database/data-source.ts
```

Prefer `npm run db:migrate` — it is the tracked, idempotent path used in go-live.

## Smoke after migrate + deploy

1. College login / register (contact phone persisted)
2. CSV invite upload with `fullName` → job completes
3. Student accept invite → locked name from CSV
4. Student certificate verify page
