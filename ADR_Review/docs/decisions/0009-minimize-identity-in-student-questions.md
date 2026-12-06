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

# Minimize identity stored with student-submitted questions

## Context and Problem Statement

The product includes an “Ask” experience for sensitive student health-education questions. A student must be able to submit a question without the application creating a direct account-to-question link. At the same time, the current endpoint uses an authenticated session to reduce unauthenticated spam. The question is how to balance abuse prevention with identity minimization and a credible privacy promise.

## Decision Drivers

* Avoid storing a `studentId` alongside the question body.
* Reduce abusive or automated submissions.
* Avoid collecting more personal information than the service needs.
* Be accurate about the limits of anonymity and the fact that free text can identify a person.

## Considered Options

* Require an authenticated session for abuse control, but persist the question without the student identity.
* Persist every question with a student foreign key for follow-up and moderation.
* Accept fully public anonymous submissions and use rate limits/CAPTCHA or another abuse-control mechanism.

## Decision Outcome

Chosen option: "Require a session for submission but do not persist the student ID with the question", because the current service uses the JWT guard for spam control, intentionally does not pass the principal identity into the resource service, stores category/body/status only, and rejects some text that resembles identifiers. This should be described as identity minimization, not guaranteed anonymity. Formal ratification remains pending.

### Consequences

* Good, because the main question record has no direct foreign key to a student account.
* Good, because account-level linkage is not needed to answer and publish a general response.
* Good, because basic rate limiting and input validation reduce low-effort abuse.
* Bad, because the service cannot directly notify the original student when an answer is ready.
* Bad, because heuristic detection cannot reliably identify every name, email, phone number or indirect identifier.
* Bad, because request logs, timestamps or infrastructure metadata may still create indirect linkage unless deliberately controlled.

### Confirmation

* Verify the question entity and insert path do not store student IDs, JWTs, IP addresses or unnecessary account metadata.
* Define the exact user-facing privacy statement and ensure it does not promise more than the implementation can guarantee.
* Review log redaction, access control for pending questions, retention and deletion rules.
* Add tests for common direct identifiers and document that the filter is best-effort rather than a guarantee.

## Pros and Cons of the Options

### Authenticated submission without a stored account link

* Good, because it combines a basic abuse barrier with data minimization.
* Good, because the resulting content can be handled independently of the student's account.
* Bad, because it cannot support direct, private follow-up without introducing a separate consented contact mechanism.

### Store the student identity with each question

* Good, because staff could follow up with the original student and investigate abuse more easily.
* Bad, because it creates a direct link between an account and sensitive question content that the current design appears to avoid.
* Bad, because it increases the privacy, access-control and retention burden.

### Public anonymous submission with abuse controls

* Good, because students could ask without creating or using an account.
* Bad, because public endpoints may attract more spam and require additional abuse-control services and operational review.

## More Information

**Implementation evidence:** `BE-Hiv-awareness-app/src/student/student.controller.ts` (`POST /student/ask` is JWT-guarded); `src/student/student-resources.service.ts`; `src/entities/anonymous-question.entity.ts`; `src/student/dto/submit-ask.dto.ts`; `src/app.module.ts` (global throttling).

**Revisit when:** the product adds private follow-up, clinical triage, moderated conversations or new anonymity requirements. Related: [ADR-0005](0005-separate-student-and-college-auth-domains.md), [ADR-0013](0013-apply-layered-api-security-controls.md).
