# AwareCampus — Architecture Snapshot

**Snapshot reviewed:** 2026-12-06  
**Purpose:** record the relevant architecture visible in the supplied frontend and backend archives. This is not a deployment diagram or a complete system architecture specification.

## Product and application boundaries

The supplied repositories identify the product as **AwareCampus**, a privacy-first student health-education programme platform for Indian campuses. The README and route structure describe student learning, onboarding, assessments, certificates, resources, anonymous questions, college staff reporting and invitation management. The frontend has a separate platform-admin content/review surface, but that surface is currently mock-backed and deny-by-default.

## Observed technology choices

| Area | Observed implementation |
|---|---|
| Web application | Next.js 16 App Router, React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/Base UI, Framer Motion, TanStack React Query |
| API | NestJS 11, REST-style HTTP endpoints, Swagger/OpenAPI support |
| Persistence | PostgreSQL, TypeORM 0.3 |
| Validation | NestJS `ValidationPipe`, `class-validator`, Zod validation in selected frontend route handlers |
| Authentication | Student and college-staff JWT strategies; separate frontend httpOnly cookies |
| Frontend/API boundary | Next.js Route Handlers and server-only API calls; a path-allowlisted student BFF route plus specific college API handlers |
| Caching | NestJS cache-manager with in-memory stores and TTLs |
| Email | Central NestJS `MailService`, Resend provider, local/log-only fallback modes |
| Tests | Jest in backend; Vitest and Playwright in frontend |
| Delivery checks | Frontend GitHub Actions workflow runs secret scan, lint, typecheck, unit tests and production build; production audit job is non-blocking |

Package manifests in the supplied snapshots specify Next.js `16.2.12`, React `19.2.4`, NestJS `11.x`, TypeORM `0.3.27`, and `pg` `8.22.0`. The backend README also identifies PostgreSQL and TypeORM as its persistence stack.

## High-level request/data flow

```mermaid
flowchart LR
    Browser[Student or college staff browser]
    Next[Next.js web application]
    Routes[Next.js Route Handlers / server-only API client]
    Nest[NestJS REST API]
    DB[(PostgreSQL)]
    Mail[Resend email service]

    Browser --> Next
    Next --> Routes
    Routes --> Nest
    Next -->|server-side fetch for rendered pages| Nest
    Nest --> DB
    Nest --> Mail
```

The browser stores session cookies named `ac_session` and `ac_college_session`; both are configured as `httpOnly`, `SameSite=Lax`, and `Secure` in production. The server-side frontend code reads the cookie and sends a Bearer token to the NestJS API. The backend remains responsible for cryptographic token validation and loading the corresponding student or staff principal.

## Backend module boundaries

The NestJS application is a modular monolith. The root module composes `AuthModule`, `CollegeModule`, `StudentModule`, `PublicModule`, and `SeedModule`. The domain areas are implemented as controllers, services, DTOs, guards/strategies and TypeORM entities. The archive does not show independently deployed backend microservices.

## Important domain behaviour visible in code

- Student and college staff authentication use separate Passport strategies and route guards.
- College staff API calls derive `collegeId` from the authenticated staff principal; college services apply that identifier to database queries.
- Learning progress, unlock logic, final assessment grading and certificate issuance run in the backend. Lesson completion and assessment submission use database transactions.
- Public certificate verification returns certificate identity/completion information but does not expose assessment score.
- Student questions are accepted through an authenticated endpoint but are persisted without a `studentId`; the service rejects some text that resembles personal identifiers.
- Invitation uploads are persisted as job records in PostgreSQL and processed asynchronously by the API process itself in batches. There is no separate queue/worker deployment visible in the archive.
- College and student content caches are process-local. Redis is mentioned as a future replacement in code comments, not as the current cache store.

## Source-snapshot limitations

The ZIP archives establish application code and documentation, not the full live production environment. They do not provide enough evidence to confirm the actual hosting topology, number of API instances, database backup/restore policy, monitoring/alerting stack, secret-management product, network segmentation, or disaster-recovery objectives. A Railway example appears in the backend go-live guide, but no complete infrastructure-as-code or deployment manifest was supplied.

The supplied documentation is not fully synchronized with the code. For example, the frontend README still describes the app as mock-data-only, while the current source includes live student and college API integrations. The review notes identify these discrepancies and other gaps.
