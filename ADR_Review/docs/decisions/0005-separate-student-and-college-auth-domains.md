---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: observed-with-hardening-gaps
confidence: medium
---

# Keep student and college staff authentication domains distinct

## Context and Problem Statement

AwareCampus has two principal types with different access rights: students use learning and personal-data functions, while college staff use institution-scoped operations and reporting. A student token must not authorize college endpoints, and a college-staff token must not authorize student endpoints. The question is whether to use one shared authorization flow or explicit principal types and session boundaries.

## Decision Drivers

* Prevent token interchange between student and college-staff route families.
* Keep institution identity derived from an authenticated staff account.
* Make browser sessions inaccessible to JavaScript.
* Support distinct login, password-reset and deactivation lifecycles.

## Considered Options

* Use separate Passport strategies/guards, token-purpose checks and distinct frontend session cookies for students and college staff.
* Use one common JWT strategy and infer authorization from user-supplied role/college parameters.
* Delegate both principal types to a third-party identity provider and map provider roles into the API.

## Decision Outcome

Chosen option: "Use separate student and college-staff authentication strategies and frontend session cookies", because the current system has distinct account models and route families. The student strategy rejects a `college_staff` claim and loads the student from the database; the college strategy requires `role: college_staff`, loads the staff member and checks that the college is active. The frontend stores these sessions separately as `ac_session` and `ac_college_session`. This is implemented, but it needs stronger token-domain hardening before being considered complete.

### Consequences

* Good, because the route families have explicit guards and principal shapes.
* Good, because a college account is linked to one `collegeId` loaded by the backend rather than trusted from the browser.
* Good, because each browser session is stored in an httpOnly cookie with `SameSite=Lax` and production `Secure` configuration.
* Bad, because both JWT modules currently read the same `JWT_SECRET` and use HS256; key compromise affects both domains.
* Bad, because the payloads do not show explicit issuer/audience/token-purpose claims, and the frontend middleware's JWT-shape check is not cryptographic validation.
* Bad, because refresh-token rotation is not implemented and clearing a cookie does not revoke a previously copied token.

### Confirmation

* Add integration tests proving student tokens fail on every college route and staff tokens fail on student routes.
* Require distinct `iss`/`aud` or token-purpose claims in each Passport strategy; consider distinct signing keys for the two trust domains.
* Define session invalidation on password reset, account deletion, college deactivation, staff removal and security incident response.
* Keep the NestJS API as the cryptographic authentication and authorization authority; never treat a frontend JWT-shape check as proof of identity.

## Pros and Cons of the Options

### Separate student and college-staff strategies

* Good, because each principal type has distinct validation and data-loading rules.
* Good, because frontend cookies and route handlers can keep the sessions separate.
* Bad, because more authentication code and tests must be maintained.

### One common strategy with role/tenant parameters

* Good, because it may reduce duplicate authentication code.
* Bad, because a shared principal model makes accidental role confusion and client-controlled tenant scope easier unless carefully constrained.

### External identity provider

* Good, because it can provide centralized account lifecycle, MFA and federation capabilities.
* Bad, because integration, account mapping, vendor cost and operational dependencies are not justified by current requirements evidenced in the archives.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/auth/auth.module.ts`, `src/auth/strategies/jwt.strategy.ts`, `src/college/college.module.ts`, `src/college/strategies/college-jwt.strategy.ts`; `FE-Hiv-awareness-app/src/lib/security/constants.ts`, `src/lib/server/session.ts`, `src/lib/server/college-session.ts`, `src/app/api/auth/session/route.ts`, `src/app/api/college/auth/session/route.ts`.

**Revisit when:** staff roles expand, platform-admin/clinician roles are introduced, MFA or SSO becomes a requirement, or session revocation requirements change. Related: [ADR-0004](0004-use-nextjs-server-side-bff.md), [ADR-0006](0006-enforce-college-tenant-scope-in-the-api.md).
