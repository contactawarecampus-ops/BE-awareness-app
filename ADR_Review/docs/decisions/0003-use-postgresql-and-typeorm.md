---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: observed
confidence: high
---

# Use PostgreSQL and TypeORM for the transactional data model

## Context and Problem Statement

AwareCampus stores students, colleges, staff, course content, enrollments, lesson/module progress, assessment attempts, invitations, certificates and reporting data. These records have relationships, uniqueness requirements and transactional updates. Some tables also use PostgreSQL-specific features such as `jsonb` and partial unique indexes. The question is which persistence model should remain the system of record.

## Decision Drivers

* Preserve referential integrity across student, college, course and progress records.
* Support transactional updates and concurrency control for learning and certificate workflows.
* Support filtering and reporting by college, course, programme, department and year.
* Keep the persistence technology understandable and operable by the current team.

## Considered Options

* Use PostgreSQL with TypeORM as the primary relational persistence layer.
* Use PostgreSQL with handwritten SQL and a thinner database access layer.
* Use a document database as the primary store.

## Decision Outcome

Chosen option: "Use PostgreSQL with TypeORM as the primary relational persistence layer", because the domain is relationship- and transaction-heavy, and the current entities, constraints and services are already built around PostgreSQL. TypeORM supplies entity mapping and repository/query-builder integration while allowing targeted SQL where required. Formal ratification remains pending.

### Consequences

* Good, because foreign keys, unique constraints, indexes and database transactions can enforce important invariants.
* Good, because the code can use explicit query builders for tenant-scoped reports and filtered rosters.
* Good, because PostgreSQL supports the JSONB and partial-index patterns already used by the application.
* Bad, because ORM mappings and handwritten SQL must remain aligned; complex reports can be harder to maintain if duplicated across both styles.
* Bad, because PostgreSQL-specific schema features make changing database engines expensive.

### Confirmation

* Verify that required foreign keys, unique constraints and indexes are represented in migrations and the live database.
* Test concurrent lesson completion, assessment submission, certificate issuance and active invitation-job creation.
* Review query plans for high-volume college roster and analytics queries as real data volume grows.

## Pros and Cons of the Options

### PostgreSQL with TypeORM

* Good, because relational constraints and ACID transactions fit the domain model.
* Good, because TypeORM provides consistent repository access and transaction-scoped entity managers.
* Bad, because ORM abstractions do not remove the need to understand generated SQL and database locking.

### PostgreSQL with handwritten SQL

* Good, because SQL can be explicit and optimized for complex reporting queries.
* Good, because fewer ORM abstraction behaviours need to be understood.
* Bad, because mapping, validation, migrations and transaction conventions would need more custom implementation and consistency discipline.

### Document database as the primary store

* Good, because flexible content documents can be stored without relational mapping.
* Bad, because the platform relies on cross-entity relationships, relational constraints, filtered roster queries and transactional updates; adopting a document store would complicate rather than simplify these workflows.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/package.json`; `src/app.module.ts`; `src/entities/*.entity.ts`; `src/student/student-lessons.service.ts`; `src/student/student-assessment.service.ts`; `src/college/college-students.service.ts`.

**Revisit when:** data volume, query workloads or operational constraints indicate a need for read replicas, partitioning, a warehouse or a specialized search store. Do not introduce a second primary database without a clear ownership and consistency requirement. Related: [ADR-0007](0007-use-versioned-database-migrations-in-production.md), [ADR-0008](0008-keep-learning-state-and-assessment-server-authoritative.md).
