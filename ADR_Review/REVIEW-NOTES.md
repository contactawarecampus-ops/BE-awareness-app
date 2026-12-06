# AwareCampus — Architecture Review Notes

**Review date:** 2026-12-06  
**Basis:** static inspection of the two uploaded ZIP archives. Dependencies were not installed and automated test suites were not executed as part of this review. Findings below are code/documentation observations and recommended follow-up, not a penetration test or a legal opinion.

## Highest-priority decisions and risks

### 1. Confirm what college staff are permitted to see — high priority

The backend college dashboard and analytics are aggregate-oriented, but `GET /api/college/students` returns individual student rows containing `firstName`, `lastName`, `email`, department, year, learning progress status and certificate code. This is more than aggregate reporting. The frontend README describes the college surface as “aggregates only,” while the current endpoint returns identifiable student-level information.

**Action:** obtain an explicit product/privacy decision on the purpose and authorization for every student-level field. Confirm the college agreement, role, least-privilege rules, export behaviour, access logging, retention and student notice. Remove fields that are not required. Add tests that demonstrate the intended data boundary. Do not describe the console as aggregate-only until the endpoint and its permissions match that claim.

### 2. Make invitation processing durable before relying on multiple API instances — high priority

Invitation upload jobs are persisted in PostgreSQL, but `createUploadJob` starts `runUploadJob` inside the same NestJS process (`void this.runUploadJob(...)`). A process-local map serializes job creation in one process, while a partial unique index limits active jobs per college in PostgreSQL. Stale jobs are marked failed after a timeout; the code does not requeue and resume unfinished work after a restart. This is a useful initial implementation for a capped pilot, but it is not equivalent to a durable distributed worker system.

**Action:** decide the required behaviour for process restarts, retries, duplicate email sends, worker concurrency and multiple API instances. Before promising reliable large-scale imports or horizontally scaling the API, move execution to a durable queue/worker (for example, a Redis-backed queue) or implement a database-claimed worker with leases, idempotency and retry/dead-letter handling.

### 3. Make a fresh production database reproducible — high priority

The go-live guide correctly says production must use `DB_SYNC=false`, and the SQL migration runner tracks ordered scripts. However, the SQL pack shown in the archive is incremental: the guide explicitly says an empty database still needs a schema-only restore or a temporary non-production `DB_SYNC=true` bootstrap. That means the checked-in migration path is not yet a self-contained reconstruction of the schema from zero.

**Action:** add a canonical baseline migration or an explicitly versioned schema bootstrap, then prove that a clean database can be created and upgraded through every migration. Document rollback/forward-fix policy, backup-before-migration expectations and migration verification in CI.

### 4. Validate PostgreSQL TLS certificates — high priority

For non-local database hosts, both the application TypeORM configuration and CLI data source set `ssl: { rejectUnauthorized: false }`. This enables TLS encryption but does not verify the database server certificate chain. Do not interpret this as full authenticated TLS.

**Action:** use the database provider's CA certificate or an equivalent trusted CA configuration and enable certificate verification. Add a deployment test that fails when the certificate cannot be validated.

### 5. Strengthen student/staff token separation and revocation — high priority

The student and staff Passport strategies are separate, and the frontend uses separate cookie names. However, both JWT modules are configured from the same `JWT_SECRET`, use HS256, and the token payloads do not include issuer/audience constraints. The current frontend testing guide states that refresh-token rotation is not implemented; the current access token lifetime is one hour. Clearing a browser cookie does not itself revoke a copied JWT.

**Action:** decide whether to use separate signing keys or, at minimum, explicit issuer/audience/token-purpose claims enforced by each strategy. Define password-reset invalidation, staff deactivation, logout, stolen-token response and revocation/session-version behaviour. Add tests proving that a token minted for one principal type cannot be used in the other route family.

## Additional implementation and documentation findings

### 6. Process-local caches need an explicit scaling threshold

College and student content caches use in-memory cache-manager stores. Cache invalidation is local to the current API process. If the API runs on multiple replicas, replicas can serve different cached values until TTL expiry. The code comments mention Redis as a future replacement.

**Action:** keep this as an accepted pilot constraint only while the backend is single-instance or stale data is tolerable. Set the trigger for adopting a shared cache and test invalidation across instances.

### 7. Platform-admin and content-review capabilities are not production-ready

The frontend contains `/admin/*` screens, but these pages import local sample data from `src/lib/data.ts`. The frontend middleware deliberately denies the platform-admin area, and the testing guide says platform-admin RBAC/medical-review is not built. No corresponding backend admin module or admin API is visible in the supplied backend source.

**Action:** keep the surface disabled. Before enabling it, design explicit platform roles and permissions, clinician/content-review authorization, approval history, audit trails and backend-enforced access controls. UI hiding or middleware redirects are not authorization boundaries.

### 8. Review frontend Content Security Policy exceptions

The Next.js security header sets `script-src 'self' 'unsafe-inline' 'unsafe-eval'`. These directives weaken the protection normally provided by a strict Content Security Policy. They may be needed by the current runtime/tooling, but their necessity is not documented.

**Action:** verify which scripts require these exceptions and evaluate nonce/hash-based script policy. Test the production build under the tightened policy before changing it.

### 9. Review the student-question anonymity claim end-to-end

The question service does not persist `studentId` and tries to reject emails, mobile numbers and some name-introduction patterns. This is data minimization, but heuristic filtering cannot guarantee anonymity: free text can still identify a person, and application/platform logs or operational metadata may create indirect linkage.

**Action:** define the precise promise (for example, “not linked to a student account in the application database” rather than unqualified anonymity), control staff access to pending questions, document retention/deletion, and confirm that request logging does not store the bearer token or unnecessary identifying details.

### 10. Synchronize the README and trackers with the current code

There are visible status discrepancies:

- The frontend README describes “Mock data only — wire to [BE] later,” but the current frontend has live NestJS integrations for student workflows and college console endpoints.
- The frontend tracker calls several college views mock-only, but the current college pages use TanStack React Query hooks and `/api/college/*` handlers backed by NestJS.
- The backend tracker marks college invitations as not done/not tested, although the supplied backend contains the routes, service, database job entity and upload-job migrations.
- Some `/admin/*` content screens do remain local/mock-backed and deny-by-default.

**Action:** update the documentation against the exact commit/release being reviewed. Keep code status, test status, and product readiness as separate fields.

### 11. Close the automated security and integration-test loop

The frontend workflow runs secret scanning, ESLint, TypeScript checks, Vitest and a production build. Playwright security/smoke tests exist, but their CI job is commented out in the supplied workflow. The production dependency audit job is `continue-on-error: true` and explicitly tracks outstanding Next/sharp advisories. The backend contains Jest unit/e2e scripts and tests, but no backend GitHub Actions workflow was present in the supplied archive.

**Action:** add a backend PR workflow; run critical Playwright security and smoke tests in CI; make dependency audit ownership and exception expiry explicit; and add cross-tenant authorization tests with at least two colleges. Keep test execution separate from static review claims.

### 12. Generate or contract-test the frontend API contract

The backend exposes Swagger/OpenAPI, while frontend API response types are maintained in frontend source files. No generated API client or shared schema package is visible in the supplied archives.

**Action:** evaluate OpenAPI-generated TypeScript types or contract tests so that DTO/response changes fail during CI rather than surfacing as runtime UI defects. Keep schema ownership with the backend API.

### 13. Define production operations outside the application code

The archives do not establish the production hosting topology, instance count, database backup/restore test frequency, regional/data-residency choice, monitoring/alerting, SLOs, incident response, secret manager, or disaster-recovery targets. The backend go-live guide contains environment and migration steps, but not enough to validate these operational controls.

**Action:** create a deployment/operations decision set or runbook covering runtime topology, database backups and restore drills, log redaction, uptime/latency monitoring, alert ownership, secret rotation, capacity, RPO/RTO and release/rollback process. Do not invent these facts in an ADR until stakeholders choose them.

## Suggested review order

1. ADR-0006 (tenant scope and student-level data visibility), ADR-0005 (authentication boundaries), and ADR-0009 (question anonymity) with the product/privacy owner.
2. ADR-0011 (invitation job durability), ADR-0007 (database bootstrap/migrations), and ADR-0010 (cache scaling) with backend and operations owners.
3. ADR-0001 through ADR-0004 and ADR-0008 to confirm the main application architecture.
4. ADR-0012 through ADR-0014 with the maintainers and delivery/QA owners.

## Review limitations

- This was a static inspection of the exact archives supplied, not a checkout of the live GitHub repositories.
- No dependency installation, runtime execution, full unit test, E2E run, load test, threat model workshop or penetration test was performed.
- Code comments, READMEs and CSV trackers were treated as evidence but cross-checked against source where possible; disagreements are called out above.
- Hosting references in repository documentation were not treated as proof of the live production configuration.
