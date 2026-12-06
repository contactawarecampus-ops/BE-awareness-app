---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: observed-with-gaps
confidence: high
---

# Apply layered security controls at API and web boundaries

## Context and Problem Statement

The application handles account credentials, student learning records, institution-level reports and sensitive free-text questions. Authentication alone does not prevent malformed input, brute-force attempts, unsafe cross-origin access or common browser attacks. The question is whether security should rely on a single perimeter control or use multiple controls at the web and API boundaries.

## Decision Drivers

* Validate and constrain untrusted request data before it reaches domain services.
* Limit abusive traffic on public/authentication-sensitive endpoints.
* Set secure HTTP headers and explicitly configure cross-origin access.
* Keep authorization decisions in backend guards/services rather than relying on UI routing.

## Considered Options

* Apply layered validation, throttling, security headers, CORS allowlisting and backend authorization.
* Rely primarily on frontend validation and route protection.
* Delegate all security enforcement to a reverse proxy/WAF.

## Decision Outcome

Chosen option: "Apply layered controls in the NestJS API and Next.js web application", because the supplied code configures NestJS `ValidationPipe` with whitelist/forbid behaviour, a global throttler and endpoint-specific limits, Helmet, production CORS configuration, backend guards and frontend security headers/path allowlists. This is a sensible baseline, but the implementation has hardening items that must remain visible in the review.

### Consequences

* Good, because request validation and throttling are enforced server-side and cannot be bypassed by skipping frontend code.
* Good, because CORS and security headers reduce several common browser attack surfaces.
* Good, because explicit authorization guards are present on student and college domain routes.
* Bad, because multiple controls and configurations must remain consistent across both applications and environments.
* Bad, because a permissive Content Security Policy can reduce the protection it is intended to provide; the current frontend CSP includes `unsafe-inline` and `unsafe-eval` for scripts.
* Bad, because the current non-local PostgreSQL TLS configuration sets `rejectUnauthorized: false`, which does not verify the server certificate chain.

### Confirmation

* Add negative tests for invalid DTO fields, rate limits, unauthenticated calls, wrong-role tokens, cross-origin requests and disallowed BFF paths.
* Review the production CSP and remove `unsafe-eval`/`unsafe-inline` where feasible using nonces or hashes.
* Configure trusted CA validation for non-local PostgreSQL connections.
* Confirm production `CORS_ORIGIN` is set to exact allowed origins.
* Run dependency audits as an owned release gate with documented exceptions and expiry dates.
* Perform periodic threat modelling for account recovery, invitation acceptance, certificate verification, free-text questions and college data access.

## Pros and Cons of the Options

### Layered API and web controls

* Good, because protections are enforced near the resources and can be independently tested.
* Good, because a compromised or bypassed frontend does not remove backend validation/authorization.
* Bad, because security headers, CORS and throttling must be maintained in more than one runtime.

### Frontend-only validation and route protection

* Good, because it can improve user feedback and prevent accidental invalid submissions.
* Bad, because an attacker can call backend endpoints without using the UI; it is not an authorization or input-validation boundary.

### Reverse proxy/WAF as the primary control

* Good, because edge controls can block common malicious traffic before it reaches application servers.
* Bad, because it cannot understand all business-level authorization rules or guarantee tenant-scoped data access.
* Bad, because the supplied archives do not define a specific WAF/reverse-proxy configuration.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/main.ts`, `src/app.module.ts`, controller-level `@Throttle` decorators and guards; `FE-Hiv-awareness-app/next.config.ts`, `src/middleware.ts`, `src/lib/security/bff-path.ts`, `e2e/security/auth-and-access.spec.ts`.

**Known hardening gaps:** Next.js CSP script directives include `unsafe-inline` and `unsafe-eval`; PostgreSQL non-local TLS disables certificate verification in the supplied TypeORM config and CLI data source. See [`REVIEW-NOTES.md`](../../REVIEW-NOTES.md).

**Revisit when:** the platform adds additional clients, external identity providers, file uploads, clinician workflows or new data sensitivity classes. Related: [ADR-0004](0004-use-nextjs-server-side-bff.md), [ADR-0005](0005-separate-student-and-college-auth-domains.md), [ADR-0006](0006-enforce-college-tenant-scope-in-the-api.md).
