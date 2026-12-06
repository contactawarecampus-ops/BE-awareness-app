---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: observed-process-local-worker
confidence: medium
---

# Track bulk invitation imports as database-backed jobs

## Context and Problem Statement

College staff can upload a CSV-derived list of student invitations. Processing up to the configured row limit requires validation, duplicate handling, invitation persistence, email dispatch and per-row outcomes. Running the entire import synchronously inside one HTTP request risks timeouts and poor user feedback. The question is how to represent and execute this work.

## Decision Drivers

* Return quickly with a job identifier and allow the frontend to poll progress.
* Persist job state and per-row results so that the user can inspect the outcome.
* Prevent multiple active imports for the same college.
* Keep processing simple for the current capped pilot while making failure semantics explicit.

## Considered Options

* Persist a job record in PostgreSQL and execute batches asynchronously inside the NestJS API process.
* Process all rows synchronously in the request/response cycle.
* Enqueue the job to a durable external worker/queue such as BullMQ with Redis.

## Decision Outcome

Chosen option: "Persist invitation jobs in PostgreSQL and process them asynchronously in the API process for the current capped workload", because the implementation creates a job row, returns its state, processes records in batches of 50, updates progress/results and enforces one active job per college with a partial unique index. This is the existing implementation, but it has a known durability limit: processing is not owned by a separate worker and stale jobs are marked failed rather than resumed after a process restart. Formal approval is pending.

### Consequences

* Good, because the request can return a job ID and the UI can poll status/progress.
* Good, because job state and row-level outcomes survive normal request completion and can be viewed later.
* Good, because the database partial unique index enforces one queued/running job per college even beyond the in-process mutex.
* Bad, because the work consumes the API process and shares its CPU/memory/failure domain.
* Bad, because a process restart can leave a job that is later marked failed; the implementation does not automatically resume the unprocessed rows.
* Bad, because multi-instance worker claiming, lease ownership, retries and exactly-once email semantics are not provided by the current in-process `void runUploadJob` execution.

### Confirmation

* Add tests for two simultaneous job submissions, worker process termination, stale-job handling, duplicate requests, partial email failure and retry behaviour.
* Explicitly document that the current job runner assumes one process for execution.
* Before horizontal scaling or high-volume imports, move execution to a durable queue/worker or add database claim/lease semantics with idempotent row processing.
* Ensure job response data does not expose invitation secrets or unnecessary personal data.

## Pros and Cons of the Options

### PostgreSQL job record plus in-process worker

* Good, because it reuses the existing database and requires no queue service.
* Good, because job status and results are queryable by college scope.
* Bad, because execution is tied to one application process and is not automatically recoverable.

### Synchronous HTTP processing

* Good, because it has fewer moving parts and returns a complete result in one call for very small lists.
* Bad, because a large upload can exceed request timeouts and provides poor progress feedback.
* Bad, because client retries can repeat expensive work unless idempotency is added.

### Durable external queue/worker

* Good, because processing can be decoupled from API lifecycle, retried and scaled independently.
* Good, because worker concurrency and backpressure can be managed explicitly.
* Bad, because it adds queue infrastructure, monitoring, deployment and failure-handling complexity.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/college/college.controller.ts` (`POST /college/invitations/jobs` and polling endpoints); `src/college/college-invites.service.ts` (`createUploadJob`, `runUploadJob`, batch size and stale-job handling); `src/entities/invite-upload-job.entity.ts`; `scripts/sql/migrations/004_invite_upload_jobs.sql`. The frontend polls active jobs through `src/lib/college/queries.ts`.

**Revisit when:** there are multiple API replicas, uploads exceed the current cap, imports must survive deployments without failure, or email delivery requires durable retry guarantees. Related: [ADR-0010](0010-use-process-local-caching-for-the-current-stage.md), [ADR-0012](0012-centralize-transactional-email-delivery.md).
