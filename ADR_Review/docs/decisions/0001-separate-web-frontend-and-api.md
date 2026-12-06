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

# Keep the web frontend and API as separate applications

## Context and Problem Statement

AwareCampus serves several distinct browser experiences: public information pages, student learning journeys, a college console and a platform-admin surface. The supplied code places the web experience in a Next.js App Router application and the domain/API behaviour in a separate NestJS application. The architectural question is whether to preserve that boundary or consolidate the backend into the frontend application.

## Decision Drivers

* Keep browser rendering and interaction concerns separate from domain rules and persistence.
* Allow backend and frontend delivery to evolve independently while retaining a clear API contract.
* Preserve server-side rendering and Next.js Route Handler capabilities.
* Avoid distributed-system overhead until independent scaling or team ownership justifies it.

## Considered Options

* Keep a separate Next.js frontend and NestJS REST API.
* Consolidate the API and web application into one Next.js full-stack application.
* Split the backend into independently deployed domain microservices.

## Decision Outcome

Chosen option: "Keep a separate Next.js frontend and NestJS REST API", because the current product already has a distinct web presentation layer and a domain-oriented API. This provides a clear ownership boundary without the operational complexity of multiple backend services. The outcome is proposed for stakeholder ratification; the implementation is observed in the supplied archives.

### Consequences

* Good, because the API can serve more than one client in the future without re-implementing domain logic.
* Good, because the frontend can use server components and route handlers without taking ownership of persistence rules.
* Good, because a modular monolith keeps backend deployment simpler than a microservice estate.
* Bad, because API contracts, deployments, local configuration and failure handling must be managed across two applications.
* Bad, because separately versioned frontend and backend releases can temporarily become incompatible unless contract changes are backward-compatible.

### Confirmation

* Confirm that frontend code calls the Nest API through server-side helpers/Route Handlers rather than connecting directly to PostgreSQL or embedding backend secrets.
* Add API contract tests for the routes used by the student and college journeys.
* Document compatible release sequencing and required environment variables for both applications.

## Pros and Cons of the Options

### Keep a separate Next.js frontend and NestJS REST API

* Good, because the frontend and backend can have different release cadence and scaling profiles.
* Good, because NestJS modules can own domain logic while Next.js owns presentation and browser-facing endpoints.
* Bad, because there are two deployables and a network boundary to operate and monitor.

### Consolidate into one Next.js full-stack application

* Good, because it may reduce deployment and local-development coordination for a small team.
* Good, because server actions and Route Handlers can directly compose web-specific features.
* Bad, because it would move existing NestJS domain logic, authentication strategies and database responsibilities into a new runtime boundary and create migration work without a demonstrated product need.

### Split the backend into microservices

* Good, because independently scaling or owned domains could eventually deploy separately.
* Bad, because the current domains share a relational data model and transactional workflows; service boundaries, network failures, data ownership and observability would add material complexity.
* Bad, because no independent scaling or team constraints are evidenced in the supplied archives.

## More Information

**Implementation evidence:** `FE-Hiv-awareness-app/package.json`, `src/app/**`, `src/lib/server/backend.ts`, `src/app/api/**`; `BE-Hiv-awareness-app/package.json`, `src/main.ts`, `src/app.module.ts`.

**Revisit when:** another client (for example, a native application) needs the API, frontend/backend teams require separate release ownership, or independent domain workloads justify a service boundary. Related: [ADR-0002](0002-use-nestjs-modular-monolith.md), [ADR-0004](0004-use-nextjs-server-side-bff.md).
