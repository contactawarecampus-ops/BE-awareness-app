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

# Enforce college tenant scope in backend queries

## Context and Problem Statement

A college console is a multi-tenant surface: one staff account must only access students, invitations, reports and programme settings belonging to its own institution. A route that accepts an arbitrary `collegeId` from the browser could expose another institution's records. The question is where tenant isolation should be enforced.

## Decision Drivers

* Treat institution boundaries as a security invariant, not a frontend filtering convention.
* Avoid trusting tenant identifiers supplied by request bodies, query strings or URL parameters.
* Keep authorization testable at the API/service layer.
* Reduce the impact of forged or modified browser requests.

## Considered Options

* Derive `collegeId` from the authenticated college-staff principal and scope every backend query with it.
* Accept `collegeId` as a client-supplied query/path/body parameter and validate it in the frontend.
* Add PostgreSQL Row-Level Security (RLS) as the primary enforcement mechanism.

## Decision Outcome

Chosen option: "Derive the college tenant from the verified staff principal and scope backend operations with that value", because the current `CollegeController` passes `user.collegeId` into college services and services filter records by that server-derived value. This makes the backend, not the browser, responsible for tenant selection. Formal ratification remains pending.

### Consequences

* Good, because tampering with a browser-supplied college ID cannot select another tenant when the service ignores that value.
* Good, because tenant scope is close to the domain query and can be verified with service/integration tests.
* Good, because the current model can use ordinary relational queries without adding RLS session-context plumbing.
* Bad, because every new query and data-access path must remember to apply the tenant predicate; a missed predicate can become a cross-tenant data leak.
* Bad, because application-level isolation does not provide an independent database enforcement layer.
* Bad, because the current college roster response includes personally identifiable student fields, so the allowed data scope also needs an explicit business/privacy decision.

### Confirmation

* Add automated cross-tenant tests using at least two colleges for roster, dashboard, analytics, invitation listing/resend, reports and programme settings.
* Ensure all college service methods accept `collegeId` from the verified principal, not from the DTO.
* Review raw SQL and query-builder joins to confirm tenant filters apply to the correct base entity.
* Decide whether PostgreSQL RLS is warranted as an additional defence for production data sensitivity.
* Review the fields exposed by `GET /api/college/students`; the implementation currently returns student name and email as well as academic/progress fields and certificate code.

## Pros and Cons of the Options

### Server-derived tenant scope

* Good, because the verified principal provides the tenant identifier and the backend applies it consistently.
* Good, because it fits the current NestJS guards and service signatures.
* Bad, because correctness depends on complete query coverage and regression testing.

### Client-supplied tenant identifier

* Good, because it can make generic multi-tenant UI components easier to parameterize.
* Bad, because a modified request can attempt to select a tenant beyond the user's authorization; frontend validation cannot be trusted as an access-control boundary.

### PostgreSQL Row-Level Security

* Good, because RLS can provide defence in depth below application services.
* Good, because accidental missing predicates may be blocked by the database.
* Bad, because pooled connections and per-request tenant context require careful transaction/session management and testing.
* Bad, because RLS does not replace application-level authorization or field-level data minimization.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/college/college.controller.ts`, `src/college/college-students.service.ts`, `src/college/college-invites.service.ts`, `src/college/college-dashboard.service.ts`, `src/college/college-analytics.service.ts`, `src/college/strategies/college-jwt.strategy.ts`.

**Revisit when:** additional tenant-scoped domains are introduced, external reporting/export is expanded, or security/compliance review requires database-level tenant isolation. Related: [ADR-0005](0005-separate-student-and-college-auth-domains.md), [ADR-0003](0003-use-postgresql-and-typeorm.md).
