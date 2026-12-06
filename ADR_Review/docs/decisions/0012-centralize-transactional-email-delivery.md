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

# Centralize transactional email delivery behind MailService

## Context and Problem Statement

AwareCampus sends several categories of transactional email: password resets, staff set-password/reset links, student invitations, college registration acknowledgements and contact notifications. If every service integrates directly with an email provider, provider details and templates become duplicated across the domain. The question is how email delivery should be exposed to the rest of the backend.

## Decision Drivers

* Centralize provider configuration and branded templates.
* Keep domain services independent of low-level provider calls.
* Support safe local development without sending real emails by default.
* Preserve the ability to replace or extend the provider later.

## Considered Options

* Centralize sends in a backend `MailService` using Resend behind a single interface.
* Call the Resend SDK directly from each domain service.
* Use an SMTP server or another transactional email provider through a common adapter.

## Decision Outcome

Chosen option: "Centralize email delivery in `MailService` and use Resend as the current provider", because the backend already centralizes email operations and template composition, reads provider credentials from configuration, and supports local/log-only modes when the key is absent or invite sending is disabled. Formal ratification remains pending.

### Consequences

* Good, because provider configuration, branding and email dispatch behaviour are maintained in one place.
* Good, because local development can avoid sending real emails and invite sending can be explicitly enabled.
* Good, because business services call semantic methods such as `sendStudentInvite` rather than constructing provider requests.
* Bad, because the implementation is coupled to Resend and needs a migration adapter if provider portability becomes important.
* Bad, because the current code does not show a transactional outbox or durable retry mechanism; an email failure can affect the request/job performing the send.
* Bad, because logs must be reviewed to ensure reset/invite URLs and token fragments are not exposed beyond appropriate development environments.

### Confirmation

* Verify every email path calls the shared service and templates have tests for required links/content.
* Keep provider keys and sender configuration out of source control.
* Test missing-key, log-only, provider-error and success behaviour.
* Define retry/idempotency and an outbox strategy before delivery becomes a critical high-volume workflow.

## Pros and Cons of the Options

### Centralized MailService with Resend

* Good, because one service owns provider integration and templates.
* Good, because configuration and log-only behaviour are consistent.
* Bad, because the provider is still a single dependency and delivery reliability is bounded by current synchronous dispatch behaviour.

### Direct provider calls from feature services

* Good, because each feature can implement its own narrow delivery behaviour.
* Bad, because credentials, templates, error handling and provider changes become duplicated and inconsistent.

### SMTP or alternative provider behind an adapter

* Good, because a provider-neutral interface can make migration easier.
* Good, because SMTP may be available in some hosting environments.
* Bad, because a provider abstraction has an ongoing design cost and should not be built beyond the needs of the current integration.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/auth/mail.service.ts`, `src/auth/email/*.template.ts`, `.env.example` (`RESEND_API_KEY`, `EMAIL_FROM`, `INVITE_EMAIL_MODE`), `src/auth/mail.service.spec.ts`.

**Revisit when:** email volume, deliverability, audit requirements or retry needs increase, or a second provider is required. Related: [ADR-0011](0011-track-invitation-imports-as-database-jobs.md).
