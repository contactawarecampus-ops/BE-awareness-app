---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: partially-observed
confidence: medium
---

# Use layered automated tests and pull-request quality gates

## Context and Problem Statement

The platform contains authentication, tenant isolation, learning progression, assessment grading, certificates, college reporting and frontend navigation. Unit tests alone cannot validate all HTTP, browser-session and authorization behaviour, while full end-to-end testing of every visual control would be expensive. The question is how to provide fast feedback while protecting the critical business and security journeys.

## Decision Drivers

* Test domain rules close to services and helpers.
* Test HTTP contracts and browser-visible security behaviour at integration boundaries.
* Keep routine pull-request feedback fast and repeatable.
* Make production-relevant security and cross-tenant regressions visible before release.

## Considered Options

* Use layered backend unit/e2e tests, frontend unit/security-helper tests and focused Playwright journeys, with automated pull-request gates.
* Rely primarily on manual QA and a small smoke test.
* Run a comprehensive browser end-to-end suite for every UI interaction on each change.

## Decision Outcome

Chosen option: "Use a layered testing strategy with focused end-to-end coverage and pull-request quality gates", because the backend includes Jest unit/e2e scripts and service tests, while the frontend includes Vitest tests, Playwright security/smoke journeys and a GitHub Actions workflow for secret scan, lint, typecheck, unit tests and production build. The strategy is only partially enforced in the supplied snapshots: the Playwright CI job is commented out, and no backend GitHub Actions workflow is present in the backend archive.

### Consequences

* Good, because most domain logic can be tested without booting a browser.
* Good, because Playwright can cover the highest-risk user-visible security paths, such as session redirects, wrong-role access and BFF denial.
* Good, because CI catches type, lint, test and build regressions before merge.
* Bad, because test suites can give false confidence if critical cross-tenant, concurrency and recovery scenarios are omitted.
* Bad, because browser tests require service setup and can increase CI time/flakiness.
* Bad, because a workflow that does not run an existing E2E suite leaves that coverage dependent on local/manual execution.

### Confirmation

* Add a backend PR workflow that installs dependencies and runs lint, typecheck/build, unit and HTTP e2e tests.
* Enable selected frontend Playwright security/smoke suites in CI, not every UI control.
* Add cross-tenant tests with two colleges, wrong-role JWT tests, job-restart/retry tests and certificate concurrency tests.
* Make dependency-audit exceptions explicit, time-bound and owned; do not silently treat a non-blocking audit as a clean bill of health.
* Record which tests were actually run for each release; documentation status alone is not execution evidence.

## Pros and Cons of the Options

### Layered automated testing

* Good, because it balances fast unit feedback with targeted integration/browser checks.
* Good, because the suite can prioritize business invariants and security-visible behaviour.
* Bad, because test boundaries and fixture management require deliberate maintenance.

### Manual QA plus a small smoke test

* Good, because it requires less test infrastructure initially.
* Bad, because authentication, authorization and data-isolation regressions can be missed or inconsistently reproduced.
* Bad, because manual checks do not provide reliable pull-request feedback.

### Full browser E2E for every interaction

* Good, because it can simulate end-to-end user workflows at a high level.
* Bad, because test runtime and maintenance cost grow quickly, and UI-level assertions are often a poor fit for pure business rules.

## More Information

**Implementation evidence:** backend `package.json`, Jest `*.spec.ts` files and `test/`; frontend `package.json`, `vitest.config.mts`, `playwright.config.ts`, `e2e/security/**`, `e2e/smoke/**`, `TESTING.md`, `.github/workflows/quality.yml`.

**Known gaps:** frontend Playwright jobs are commented out in the supplied workflow; the frontend production audit job uses `continue-on-error: true`; the backend archive has local test scripts but no GitHub Actions workflow. Related: [ADR-0005](0005-separate-student-and-college-auth-domains.md), [ADR-0006](0006-enforce-college-tenant-scope-in-the-api.md), [ADR-0013](0013-apply-layered-api-security-controls.md).
