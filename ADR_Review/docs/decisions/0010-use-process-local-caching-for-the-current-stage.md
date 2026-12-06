---
status: proposed
date: 2026-12-06
decision-makers: "{Product Owner, Technical Lead, Backend Lead, Frontend Lead — to be confirmed}"
consulted: "{Privacy/Security reviewer, Operations, College stakeholder — where relevant}"
informed: "{Application contributors}"
category: architecture
implementation: observed
confidence: medium
---

# Use process-local caching for the current deployment stage

## Context and Problem Statement

The backend repeatedly reads relatively stable content such as lessons, FAQs and resources, and it computes college dashboard, analytics, filter and student-list results. Caching can reduce repeated database work. The current implementation uses in-memory cache-manager stores with configurable TTLs for college data and a short TTL for student content. The question is whether to keep this simple approach or introduce shared cache infrastructure now.

## Decision Drivers

* Reduce repeated reads for stable content and expensive aggregate queries.
* Avoid a new infrastructure dependency before throughput requires it.
* Keep cache keys and service call sites portable to another cache store.
* Avoid serving stale or cross-tenant data after writes.

## Considered Options

* Use process-local in-memory caches with bounded size, TTLs and explicit invalidation.
* Do not cache and read PostgreSQL on every request.
* Use a shared distributed cache such as Redis from the beginning.

## Decision Outcome

Chosen option: "Use process-local caches for the current stage", because the backend registers cache-manager's in-memory store and the college cache service documents Redis as a later store replacement. This is a stage-specific cost/simplicity choice, not a multi-instance cache design. Formal ratification remains pending.

### Consequences

* Good, because the service can reduce repeated database reads without adding Redis provisioning and operational ownership.
* Good, because TTLs and cache keys are already centralized in cache services.
* Bad, because each API process has its own cache; invalidation in one process does not invalidate another process.
* Bad, because restarts clear the cache and a multi-replica deployment can serve different values until TTL expiry.
* Bad, because cache correctness must be reviewed whenever writes affect cached reports, lists or content.

### Confirmation

* Document the supported deployment assumption (single API instance unless shared-cache coherence is added).
* Test that relevant writes invalidate all affected keys within the same process.
* Before adding multiple API replicas, adopt a shared cache or explicitly accept bounded staleness and test it.
* Monitor cache hit rate, query latency and database load to determine whether Redis is justified.

## Pros and Cons of the Options

### Process-local cache

* Good, because it is simple and has no separate service cost.
* Good, because it supports an incremental move to a shared cache through the cache-manager abstraction.
* Bad, because coherence and invalidation are not shared across replicas.

### No cache

* Good, because the database remains the only source of truth and stale-cache risk disappears.
* Bad, because repetitive dashboard, roster and content reads can increase database load and response latency.

### Shared Redis cache

* Good, because multiple API instances can share data and invalidation.
* Good, because it can support broader job/coordination patterns if those are deliberately designed.
* Bad, because it adds infrastructure, credentials, monitoring, availability and cache-failure behaviour to operate.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/college/college.module.ts`, `src/college/college-cache.service.ts`, `src/student/student.module.ts`, `src/student/student-content-cache.service.ts`, `.env.example` (college cache TTL configuration/comments).

**Revisit when:** the API is scaled beyond one process, cache invalidation becomes inconsistent, measured database load justifies a shared cache, or the invitation worker is moved to a Redis-backed queue. Related: [ADR-0011](0011-track-invitation-imports-as-database-jobs.md).
