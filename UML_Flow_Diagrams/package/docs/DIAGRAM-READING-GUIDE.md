# Diagram Reading Guide

## 01 — Role and entry-point boundaries

Shows only authenticated identities and public entry points found in the code. Student and College Staff have separate JWT strategies and separate session cookies in the Next.js frontend. Platform operations activation is shown as a command-line task, not as an app role.

## 02 — Student journey: account to certificate

Combines the self-service registration and college invitation routes, then follows the shared student onboarding and course-completion journey. The final assessment is unlocked only after all course modules have been completed. A certificate is issued when the attempt passes the course threshold and the course has certificate issuance enabled. Retakes are allowed.

## 03 — College staff journey and invitation workflow

The college submits a public pilot registration. The college record remains inactive until an operator runs the activation script, which triggers a set-password invitation for the first staff contact. Staff then sign in and use the college console. The invitation-upload job is recorded in PostgreSQL but its work is launched by the NestJS service inside the running API process; it is not represented as an independent worker service.

## 04 — Implemented use cases

An implementation-level use-case view. It intentionally does not include the wider product-document roles (program manager, teacher, counsellor, parent, clinical professional or peer supporter) because they do not have independent implemented user/permission flows in this code snapshot.

## 05A — Tenancy, identity and invitations

Shows College, CollegeStaff, Student, StudentInvitation, InviteUploadJob, Course and CollegeCourseSetting. It focuses on the college ownership boundary and the records used for college-managed onboarding and per-college course visibility.

## 05B — Course progression

Shows Student, Enrollment, Course, CourseModule, Lesson, LessonProgress and ModuleProgress. It focuses on the persisted learning structure and per-student progress records.

## 05C — Assessment and certification

Shows Student, Course, AssessmentQuestion, AssessmentAttempt and Certificate. It focuses on the final assessment outcome and the course-level settings that govern passing and certificate issuance.

All three are simplified UML domain views, not complete database ERDs: utility tables, reset-token tables, seed/content resources and every column are omitted for readability.

## 06 — Application component architecture

Shows the deployed code boundaries: Next.js browser app, middleware/session-cookie layer, Next.js API routes/BFF, NestJS modular monolith, Passport/JWT guards, TypeORM/PostgreSQL and MailService. It does not imply microservices, a message broker or a separate worker.

## 07 — Final assessment and certificate issuance

Sequence of GET assessment, eligibility validation, answer submission, backend grading, persistent attempt update and conditional certificate creation. Individual answers are not persisted as answer records; the attempt is aggregate-only in the entity model.

## 08 — College invitation upload and student claim

Sequence from the staff console to the invite upload endpoint and API-process job. The student then previews and accepts an invitation. The invitation is marked used, the student is enrolled and authenticated.

## 09 — Course progression

Models the lesson/module unlock mechanics and the final assessment result. Lesson and module states reflect the statuses in the backend entities (`locked`, `current`, `done`, `in_progress`, `complete`). The assessment can be retried after a failing result.

## Scope warning

These are as-built diagrams for the supplied repository snapshot. They are not target-state diagrams for the broader school wellbeing platform described in the product documentation. Features that are in the requirements but absent from the code are catalogued in `IMPLEMENTATION-AND-ROLE-MAPPING.md` rather than drawn as implemented functionality.
