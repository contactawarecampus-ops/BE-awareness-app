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

# Keep learning progress and assessment results server-authoritative

## Context and Problem Statement

The platform unlocks lessons and modules, records completion, grades a final assessment and issues certificates. These are business outcomes that must not be decided by browser state: a client can be modified, replayed or sent requests out of order. The question is where to enforce progress transitions, assessment rules and certificate issuance.

## Decision Drivers

* Prevent a client from marking locked content complete or assigning itself a passing score.
* Make lesson completion idempotent and safe under retries/concurrent requests.
* Keep assessment answers and pass thresholds under backend control.
* Issue at most one certificate for a student/course while keeping the result auditable in the database.

## Considered Options

* Keep progress transitions, grading and certificate issuance in the backend with transactional database updates.
* Let the frontend calculate completion and send the final progress/score to the API.
* Use an event-sourced learning history as the primary model.

## Decision Outcome

Chosen option: "Keep learning state and assessment outcomes authoritative in the NestJS API", because the current implementation validates enrollment and lock state server-side, completes lessons in a transaction, grades the final assessment from the database question bank, and issues certificates from the same backend transaction. The frontend presents results but does not decide whether a pass or certificate exists. Formal ratification remains pending.

### Consequences

* Good, because users cannot earn progress or a certificate solely by editing browser state.
* Good, because database transactions and unique constraints protect important progress and certificate invariants.
* Good, because assessment question answers are not returned before submission and the backend enforces the pass threshold.
* Bad, because progress transitions require API availability and database work even when the UI could optimistically update.
* Bad, because transaction/locking logic needs careful integration tests for concurrent submissions and retries.
* Bad, because detailed event history/audit reconstruction is limited compared with a dedicated immutable event log.

### Confirmation

* Add tests for repeated lesson-completion requests, out-of-order completion, locked lesson access and concurrent completion.
* Add tests proving the assessment cannot be submitted before all required modules are complete, that the server grades all expected questions, and that retakes follow the documented rule.
* Verify unique constraints and concurrency handling for assessment attempts and certificates.
* Confirm public certificate verification never returns assessment score or private account data.

## Pros and Cons of the Options

### Backend-authoritative transactional state

* Good, because the API is the trusted decision point and PostgreSQL can atomically update related records.
* Good, because the current product rules can be tested at the service/API boundary.
* Bad, because some screens may need optimistic UI states and should reconcile with API results.

### Frontend-authoritative progress and grading

* Good, because UI interactions can be implemented quickly with local state.
* Bad, because client-side rules can be bypassed and would not be a trustworthy source for institutional reporting or certificate issuance.

### Event-sourced learning history

* Good, because every learning transition could be retained as an immutable event for audit and future analysis.
* Bad, because it adds event schema/versioning, projection and operational complexity; the current requirements do not demonstrate the need for that model.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/student/student-lessons.service.ts` (`completeLesson` transaction and lock handling); `src/student/student-assessment.service.ts` (`submitAssessment` transaction, grading and certificate logic); `src/entities/lesson-progress.entity.ts`, `src/entities/module-progress.entity.ts`, `src/entities/assessment-attempt.entity.ts`, `src/entities/certificate.entity.ts`; `src/public/public-certificates.controller.ts`.

**Revisit when:** regulated accreditation requires a stronger immutable audit trail, learning rules become more complex, or offline-first learning is introduced. Related: [ADR-0003](0003-use-postgresql-and-typeorm.md), [ADR-0007](0007-use-versioned-database-migrations-in-production.md).
