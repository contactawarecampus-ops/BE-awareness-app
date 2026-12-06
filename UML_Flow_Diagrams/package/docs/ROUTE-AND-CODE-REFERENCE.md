# Route and Code Reference

This document records the main implementation anchors reviewed when drawing the diagrams. Paths are relative to the relevant repository root.

## Student identity and learning

| Concern | Frontend anchor | Backend anchor |
|---|---|---|
| Student registration | `src/app/(auth)/register/page.tsx`, `src/components/auth/register-form.tsx`, `src/app/api/auth/register/route.ts` | `src/auth/auth.controller.ts` (`POST /auth/register`), `src/auth/auth.service.ts` (`register`, `enrollInDefaultCourse`) |
| Student sign in / session | `src/components/auth/login-form.tsx`, `src/app/api/auth/session/route.ts`, `src/lib/server/session.ts` | `src/auth/auth.controller.ts` (`POST /auth/login`, `GET /auth/me`), `src/auth/auth.service.ts`, `src/auth/strategies/jwt.strategy.ts` |
| Student route protection | `src/middleware.ts`, `src/lib/security/routes.ts`, `src/lib/auth/routing.ts` | `src/auth/guards/jwt-auth.guard.ts` |
| Privacy/language onboarding | `src/app/onboarding/privacy/page.tsx`, `src/components/onboarding/privacy-got-it-button.tsx`, `src/app/onboarding/language/page.tsx`, `src/components/onboarding/language-onboarding-form.tsx` | `src/student/student.controller.ts` (`PATCH /student/preferences`), `src/student/student.service.ts` |
| Student dashboard/catalogue | `src/app/dashboard/page.tsx`, `src/app/hub/page.tsx`, `src/app/learn/page.tsx` | `src/student/student.controller.ts` (`GET /student/dashboard`, `GET /student/courses`), `src/student/student.service.ts` |
| Lesson access/progress | `src/app/learn/lessons/[lessonId]/page.tsx`, `src/components/learn/complete-lesson-button.tsx` | `src/student/student.controller.ts` (`GET /student/lessons/:lessonSlug`, `POST /student/lessons/:lessonSlug/complete`), `src/student/student-lessons.service.ts` |
| Final assessment | `src/app/learn/assessment/page.tsx`, `src/components/learn/assessment-interactive.tsx`, `src/components/learn/result-view.tsx` | `src/student/student.controller.ts` (`GET /student/assessment`, `POST /student/assessment/submit`), `src/student/student-assessment.service.ts` |
| Certificate | `src/app/certificate/page.tsx`, `src/app/certificate/[courseSlug]/page.tsx`, `src/components/certificate/verify-certificate-form.tsx` | `src/student/student.controller.ts` (`GET /student/certificate(s)`), `src/public/public-certificates.controller.ts` (`GET /public/certificates/:code`) |
| Other student actions | `src/app/profile/page.tsx`, `src/app/resources/page.tsx`, `src/app/ask/page.tsx` | `src/student/student.controller.ts` (`profile`, `data-export`, `account/delete`, `resources`, `faq`, `ask`) |

## College staff identity and console

| Concern | Frontend anchor | Backend anchor |
|---|---|---|
| College registration | `src/app/(public)/for-colleges/page.tsx`, `src/app/api/college/register/route.ts` | `src/college/college.controller.ts` (`POST /college/register`), `src/college/college-auth.service.ts` (`registerCollege`) |
| Activation / initial password | Operations command, not a browser route | `scripts/activate-college.ts`, `src/college/college-auth.service.ts` (`activateCollege`, `resetPassword`) |
| College staff sign-in/session | `src/components/college/college-login-form.tsx`, `src/app/api/college/auth/session/route.ts`, `src/lib/server/college-session.ts` | `src/college/college.controller.ts` (`POST /college/auth/login`, `GET /college/auth/me`), `src/college/college-auth.service.ts`, `src/college/strategies/college-jwt.strategy.ts` |
| College route protection | `src/middleware.ts`, `src/lib/security/routes.ts` | `src/college/guards/college-jwt-auth.guard.ts` |
| Overview / students / analytics | `src/app/college/(console)/page.tsx`, `students/page.tsx`, `analytics/page.tsx`, `src/components/layout/college-shell.tsx` | `src/college/college.controller.ts` (`GET /college/dashboard`, `/students`, `/analytics`), related College* services |
| Programme visibility | `src/app/college/(console)/programmes/page.tsx` | `src/college/college.controller.ts` (`GET /college/programmes`, `PATCH /college/programmes/:courseSlug`), `src/college/college-programmes.service.ts` |
| Reports | `src/app/college/(console)/reports/page.tsx`, `reports/[slug]/page.tsx` | `src/college/college.controller.ts` (`GET /college/reports`, `GET /college/reports/:courseSlug`), `src/college/college-reports.service.ts` |
| Invitations | `src/app/college/(console)/invitations/page.tsx`, `src/app/api/college/invitations/*` | `src/college/college.controller.ts` (`invitations*`), `src/college/college-invites.service.ts` |
| Student invitation claim | `src/components/auth/accept-invite-form.tsx`, `src/app/api/invite/accept/route.ts`, `src/app/api/invite/preview/route.ts` | `src/college/college.controller.ts` (`GET /college/invitations/preview`, `POST /college/invitations/accept`), `src/college/college-invites.service.ts` |

## Application structure / data model

| Concern | Code anchors |
|---|---|
| NestJS module composition | `src/app.module.ts`, `src/auth/auth.module.ts`, `src/college/college.module.ts`, `src/student/student.module.ts`, `src/public/public.module.ts` |
| Frontend BFF | `src/app/api/bff/[...path]/route.ts`, `src/lib/server/backend.ts`, `src/lib/security/bff-path.ts` |
| College / student identities | `src/entities/college.entity.ts`, `src/entities/college-staff.entity.ts`, `src/entities/student.entity.ts` |
| Courses and progress | `src/entities/course.entity.ts`, `course-module.entity.ts`, `lesson.entity.ts`, `enrollment.entity.ts`, `lesson-progress.entity.ts`, `module-progress.entity.ts` |
| Assessment and certificates | `src/entities/assessment-question.entity.ts`, `assessment-attempt.entity.ts`, `certificate.entity.ts`, `certificate-counter.entity.ts` |
| Invitations | `src/entities/student-invitation.entity.ts`, `invite-upload-job.entity.ts` |
| Per-college course controls | `src/entities/college-course-setting.entity.ts` |
| Persistence and global throttling | `src/app.module.ts` (TypeORM/PostgreSQL, global throttler) |

## Access-boundary checks

- `FE/src/middleware.ts` includes the explicit comment `Platform admin — still deny everyone` and redirects `/admin/*` away.
- `BE/src/college/strategies/college-jwt.strategy.ts` returns the role literal `college_staff`.
- `BE/src/entities/college-staff.entity.ts` has `collegeId` but no staff-role property.
- `BE/src/auth/strategies/jwt.strategy.ts` resolves student tokens to a Student record and rejects `role === 'college_staff'`.
- `BE/src/auth/auth.service.ts` comments that partner-college membership is based on CSV invites and self-serve signup is put in the Independent pool.
