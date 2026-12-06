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

# Use a NestJS modular monolith for backend domains

## Context and Problem Statement

The backend contains several cohesive domains: student identity and learning, college staff and institutional operations, public verification/contact endpoints, shared authentication and database/seed setup. These domains need clear ownership, but the current feature set does not demonstrate a need for independently deployed services. The question is how the backend should be structured as these domains grow.

## Decision Drivers

* Keep related use cases and persistence rules close to their domain.
* Make module boundaries visible and testable.
* Allow transactional operations to span related tables without distributed transactions.
* Keep deployment, debugging and operations manageable for the current product stage.

## Considered Options

* Organize the backend as a NestJS modular monolith.
* Keep a largely unstructured single application with shared services and repositories.
* Split student, college, identity and public capabilities into microservices.

## Decision Outcome

Chosen option: "Organize the backend as a NestJS modular monolith", because the supplied application already separates `AuthModule`, `StudentModule`, `CollegeModule`, `PublicModule` and `SeedModule` while sharing one NestJS runtime and database. This is a reasonable balance between modularity and operational simplicity. Formal approval remains pending.

### Consequences

* Good, because controllers, services, DTOs, guards and entities can be organized around domain responsibilities.
* Good, because lesson progress and assessment/certificate workflows can use PostgreSQL transactions within one service boundary.
* Good, because the product can evolve without introducing distributed deployment and messaging costs prematurely.
* Bad, because modules can still become coupled through imports and shared entities; a modular monolith does not enforce clean architecture automatically.
* Bad, because all backend modules share a process lifecycle and deployment blast radius.

### Confirmation

* Review dependency direction between modules during PR review; avoid cross-domain service cycles and uncontrolled direct repository access.
* Keep module-specific unit tests and API integration tests.
* Extract a domain only when there is evidence of independent release/scaling needs and a clear data ownership/API boundary.

## Pros and Cons of the Options

### NestJS modular monolith

* Good, because Nest module metadata makes feature boundaries explicit.
* Good, because data transactions can remain local to the PostgreSQL database.
* Bad, because boundaries rely on team discipline and can erode over time.

### Unstructured single application

* Good, because it has the lowest initial structure and fewer abstractions.
* Bad, because shared services and repositories can make domain ownership, testing and change impact difficult to understand.

### Domain microservices

* Good, because domains could scale and deploy independently if real differences emerge.
* Bad, because it would introduce inter-service authentication, network failure handling, data consistency and observability requirements before the supplied product demonstrates a need.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/app.module.ts`, `src/auth/auth.module.ts`, `src/student/student.module.ts`, `src/college/college.module.ts`, `src/public/public.module.ts`.

**Revisit when:** a domain has a demonstrably different scaling profile, release cadence, security boundary or ownership model. Related: [ADR-0001](0001-separate-web-frontend-and-api.md), [ADR-0003](0003-use-postgresql-and-typeorm.md).
