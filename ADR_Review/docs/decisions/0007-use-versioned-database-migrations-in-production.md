---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: partially-observed
confidence: high
---

# Use versioned database migrations in production

## Context and Problem Statement

The application schema evolves as features add fields, indexes, constraints and tables. Automatically synchronizing ORM entities against a live production database risks unintended schema changes or destructive drift. The backend already blocks `DB_SYNC=true` for production and provides an ordered SQL migration runner with a verification script. The question is how schema changes should be introduced and reproduced across environments.

## Decision Drivers

* Make production schema changes explicit, reviewable and repeatable.
* Avoid runtime schema mutation at application startup.
* Verify that required tables, columns and indexes exist after deployment.
* Support a clean database bootstrap, not only incremental upgrades from a pre-existing schema.

## Considered Options

* Use versioned, reviewed migrations for production and allow schema synchronization only for local development.
* Allow TypeORM `synchronize` in production to keep entities and schema aligned automatically.
* Apply manual SQL changes directly to production without a migration ledger.

## Decision Outcome

Chosen option: "Use versioned migrations in production; keep automatic synchronization restricted to local development", because the backend explicitly refuses `DB_SYNC=true` in production and the go-live guide directs operators to `npm run db:migrate` followed by `npm run db:verify`. The current SQL pack is an incremental migration set, however, and is not yet a complete empty-database baseline. The decision is therefore only partially implemented from a reproducibility perspective.

### Consequences

* Good, because schema changes can be reviewed in source control and associated with code changes.
* Good, because the migration runner records applied files and runs each SQL file transactionally.
* Good, because verification checks critical schema elements before go-live.
* Bad, because schema rollout becomes an explicit release step that must be coordinated with application compatibility.
* Bad, because the supplied go-live guide still requires a schema-only restore or temporary non-production `DB_SYNC=true` for an empty database.
* Bad, because rollback strategy and expand/contract compatibility are not fully specified in the supplied material.

### Confirmation

* Add a canonical baseline migration or schema bootstrap that can create the database from zero.
* Test migration of an empty database and an existing supported schema in CI.
* Require backup/restore readiness and a reviewed migration plan before production schema changes.
* Keep `DB_SYNC=false` in staging and production and fail deployment checks if it is enabled.
* Verify migration results with `npm run db:verify`.

## Pros and Cons of the Options

### Versioned production migrations

* Good, because changes are explicit, traceable and repeatable.
* Good, because operations can verify the target schema before the application relies on it.
* Bad, because teams must manage compatibility between old and new application versions during rolling deployments.

### Production ORM synchronization

* Good, because it may reduce manual migration work for simple development changes.
* Bad, because automatic schema changes at startup are harder to audit and control in production.
* Bad, because an entity change can create a live schema change without an explicit deployment review.

### Manual production SQL

* Good, because an operator can perform a targeted urgent fix.
* Bad, because untracked changes create drift and make environment reconstruction difficult.
* Bad, because repeated deployment and disaster recovery become dependent on undocumented operational memory.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/app.module.ts` (production guard on `DB_SYNC`); `scripts/db-migrate.ts`; `scripts/db-verify.ts`; `scripts/sql/GO_LIVE.md`; `scripts/sql/migrations/*.sql`.

**Known gap:** `GO_LIVE.md` explicitly states that the SQL pack only adds deltas and an empty database needs a schema-only dump or temporary non-production synchronization. Close this before treating the migration strategy as fully reproducible.

**Revisit when:** a migration framework or schema ownership model changes, zero-downtime rollout requirements increase, or the team adopts blue/green deployment. Related: [ADR-0003](0003-use-postgresql-and-typeorm.md).
