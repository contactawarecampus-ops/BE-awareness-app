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

# Use Next.js server-side handlers as the browser API boundary

## Context and Problem Statement

The NestJS API authenticates requests with Bearer JWTs. A browser application that stores these tokens in JavaScript-accessible storage would expose them to theft if script execution is compromised. The frontend needs a same-origin way to manage sessions, validate browser inputs and forward only the required API calls to the backend. The question is whether the browser should call NestJS directly or use a server-side boundary in Next.js.

## Decision Drivers

* Keep access tokens out of browser JavaScript and local/session storage.
* Avoid forwarding arbitrary browser headers or arbitrary paths to the backend.
* Provide same-origin session endpoints and frontend-specific response shaping.
* Preserve a clear rule that the NestJS API performs final authentication and authorization.

## Considered Options

* Use Next.js Route Handlers/server-only helpers as a Backend-for-Frontend (BFF).
* Call the NestJS API directly from browser code using a Bearer token.
* Introduce a separate API gateway/BFF service.

## Decision Outcome

Chosen option: "Use Next.js Route Handlers and server-only helpers as the BFF", because the frontend already has server-only backend calls, httpOnly session cookies and route handlers that forward controlled requests to NestJS. The generic BFF route uses an allowlist for student paths; college operations use specific route handlers that read the college session. Formal ratification remains pending.

### Consequences

* Good, because browser JavaScript cannot directly read the httpOnly session token.
* Good, because the frontend can constrain proxy paths, validate request bodies and normalize errors.
* Good, because the API URL and backend credentials remain server-side configuration.
* Bad, because each proxied endpoint adds code and another operational boundary to monitor.
* Bad, because inconsistent handlers can accidentally omit a session check, validation step, cache policy or error mapping.
* Bad, because the frontend server becomes a required hop for browser API traffic.

### Confirmation

* Confirm that tokens are never returned to client components or persisted in localStorage/sessionStorage.
* Test every BFF/college Route Handler for missing, invalid, expired and wrong-role sessions.
* Keep the BFF path allowlist deny-by-default and add tests for traversal and unapproved prefixes.
* Ensure `backendFetch` only forwards explicitly constructed headers and uses `cache: "no-store"` for authenticated requests.

## Pros and Cons of the Options

### Next.js BFF

* Good, because it uses the existing Next.js runtime and same-origin request model.
* Good, because server-only modules can read httpOnly cookies and call the API without exposing secrets.
* Bad, because Route Handler coverage must be reviewed whenever backend routes are added.

### Browser-to-Nest direct calls

* Good, because the network path and implementation are simpler.
* Good, because the API can be consumed without a frontend proxy.
* Bad, because the browser must hold and attach credentials, increasing exposure and CORS/token-management complexity.

### Separate API gateway/BFF service

* Good, because a gateway could centralize policies shared by multiple frontends.
* Bad, because it adds a third deployable and another network/configuration boundary without a demonstrated need in the supplied project.

## More Information

**Implementation evidence:** `FE-Hiv-awareness-app/src/lib/server/backend.ts`, `src/lib/server/session.ts`, `src/lib/server/college-session.ts`, `src/app/api/bff/[...path]/route.ts`, `src/lib/security/bff-path.ts`, `src/app/api/auth/session/route.ts`, `src/app/api/college/**/route.ts`.

**Revisit when:** multiple clients need a common gateway, the BFF becomes a scaling bottleneck, or session management moves to an external identity provider. Related: [ADR-0001](0001-separate-web-frontend-and-api.md), [ADR-0005](0005-separate-student-and-college-auth-domains.md).
