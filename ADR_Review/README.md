# AwareCampus — Architecture Decision Records

**Review package date:** 2026-12-06  
**Source scope:** the backend and frontend ZIP archives supplied in this conversation, plus the MADR reference material listed in [`SOURCES.md`](SOURCES.md).

## Purpose

This package records the architecture that can be observed in the supplied AwareCampus repositories and turns the important choices into reviewable MADR-style decision records. It is intended to help the product and engineering stakeholders understand what is in place, why it may make sense for the current business use case, what it costs, and what should be improved before the platform grows.

The uploaded repositories identify the product as **AwareCampus** (`BE-Hiv-awareness-app` and `FE-Hiv-awareness-app`, with AwareCampus branding and documentation). This package therefore treats AwareCampus as the application under review.

## Important status note

All records currently have `status: proposed`. The code demonstrates that many of these choices are already implemented, but the ZIP archives do not prove that the choices were formally approved by the product owner, engineering leads, privacy stakeholders, or operations. `implementation` metadata distinguishes observed implementation from the proposal's approval status. Change a record to `accepted` only after the relevant decision-makers review and agree to it.

These are not claims that the architecture is complete or production-ready. In particular, the package calls out unresolved privacy, deployment, reliability, security, and operational questions in [`REVIEW-NOTES.md`](REVIEW-NOTES.md).

## How to use this package

1. Read [`ARCHITECTURE-SNAPSHOT.md`](ARCHITECTURE-SNAPSHOT.md) for the system boundary and the implementation facts used in the records.
2. Review [`REVIEW-NOTES.md`](REVIEW-NOTES.md) before approving any ADR. The findings are intentionally separate from the decisions so that observations and proposed actions are not confused.
3. Review the individual files in [`docs/decisions/`](docs/decisions/). Each file addresses one architectural question and includes alternatives, consequences, confirmation criteria, and repository evidence.
4. Fill in the decision-makers and consulted stakeholders, discuss the trade-offs, and update the status/date when approved or rejected.
5. Keep future records in `docs/decisions/` using the next four-digit number and the same MADR structure.

## Decision index

| ADR | Topic | Current implementation evidence | Review focus |
|---|---|---|---|
| [0001](docs/decisions/0001-separate-web-frontend-and-api.md) | Separate web frontend and API | Observed | Deployment/API contract ownership |
| [0002](docs/decisions/0002-use-nestjs-modular-monolith.md) | NestJS modular monolith | Observed | Module boundaries and coupling |
| [0003](docs/decisions/0003-use-postgresql-and-typeorm.md) | PostgreSQL and TypeORM | Observed | Relational consistency and migrations |
| [0004](docs/decisions/0004-use-nextjs-server-side-bff.md) | Next.js server-side BFF | Observed | Browser/API trust boundary |
| [0005](docs/decisions/0005-separate-student-and-college-auth-domains.md) | Separate student and college authentication domains | Observed, with hardening gaps | Token audience, key separation, revocation |
| [0006](docs/decisions/0006-enforce-college-tenant-scope-in-the-api.md) | Server-enforced college tenant scope | Observed | Cross-tenant tests and PII exposure |
| [0007](docs/decisions/0007-use-versioned-database-migrations-in-production.md) | Versioned production schema migrations | Partially observed | Empty-database bootstrap and rollback |
| [0008](docs/decisions/0008-keep-learning-state-and-assessment-server-authoritative.md) | Server-authoritative learning state | Observed | Invariants, concurrency and auditability |
| [0009](docs/decisions/0009-minimize-identity-in-student-questions.md) | Identity minimization for student questions | Observed | Anonymity limits and retention |
| [0010](docs/decisions/0010-use-process-local-caching-for-the-current-stage.md) | Process-local caching for the current stage | Observed | Multi-instance cache coherence |
| [0011](docs/decisions/0011-track-invitation-imports-as-database-jobs.md) | Database-tracked invitation import jobs | Observed, process-local worker | Durable execution and retry semantics |
| [0012](docs/decisions/0012-centralize-transactional-email-delivery.md) | Centralized email delivery through Resend | Observed | Outbox, retry and provider portability |
| [0013](docs/decisions/0013-apply-layered-api-security-controls.md) | Layered API security controls | Observed, with gaps | CSP, database TLS and security tests |
| [0014](docs/decisions/0014-use-layered-automated-testing-and-quality-gates.md) | Layered automated testing and quality gates | Partially observed | E2E in CI and backend CI coverage |

## MADR conventions used

- File names use a four-digit sequence and lower-case dash-separated titles.
- One ADR captures one decision; larger system descriptions remain in the architecture snapshot or separate design documents.
- The records use the MADR sections: context/problem, decision drivers, considered options, outcome, consequences, confirmation, pros/cons, and more information.
- The records prefer evidence from the supplied repositories over undocumented assumptions.
- A `proposed` status is used until accountable stakeholders ratify the record.

See [`SOURCES.md`](SOURCES.md) for the MADR pages and supporting guidance.
