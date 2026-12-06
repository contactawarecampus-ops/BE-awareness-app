# Implementation and Role Mapping

## 1. Executive summary

The codebase's implemented application flow is narrower than the wider student health and wellness platform described in the three Markdown documents. The supplied frontend and backend implement an awareness-course platform with student accounts, course progress, a final assessment, certificates, and a college staff console for invitations, cohort-level student views, analytics, programme visibility and reports.

For the diagrams, **implementation evidence takes precedence**. A product requirement is included only where a corresponding route, page, controller/service, entity or working code path is present in the supplied repositories.

## 2. Roles that are implemented

| Role / identity | Evidence in code | Capabilities included in diagrams | Limitations |
|---|---|---|---|
| Student | `Student` entity; `/auth/*`; student JWT strategy; `/student/*`; student pages and shell | Register, log in, onboarding preferences, dashboard, course catalogue, lessons, final assessment, certificates, resources/FAQ, anonymous ask, profile/data controls | Auth is email/password, not phone OTP. No implemented teacher/counsellor/parent permissions are attached to students. |
| College Staff | `CollegeStaff` entity; JWT payload role `college_staff`; `CollegeJwtAuthGuard`; `/college/*`; college console | Register college pilot, sign in, view dashboard/students/analytics/reports, change programme visible/locked setting, upload/list/resend invitations and poll upload jobs | All staff use the same role/permission set. There is no teacher / sub-admin / college super-admin permission distinction. |
| Public visitor | Public routes/pages; certificate and outcome-report verification controllers | View public pages, submit contact message, verify certificate code and outcome report identity | Not an authenticated staff/student role. |
| Platform operations (manual operational action) | `scripts/activate-college.ts` invokes `CollegeAuthService.activateCollege()` | Activate a college after registration and trigger staff set-password email | This is a CLI/operations task, not an authenticated in-app Organizer or Super Admin journey. |

## 3. Role concepts in the product documents that are not implemented in these repositories

The product overview describes Super admin, Content / clinical reviewer, Program manager (NGO / CSR / district), Organisation admin, Teacher / health ambassador, Counsellor, Clinical professional, Student, Parent / guardian and Peer supporter. The MVP scope also refers to Program manager, School admin, Teacher and Counsellor. The user's requested labels Organizer, College Super Admin and Sub-admin / Staff were checked against the same code snapshot.

The following are **not represented as separate, working authenticated roles** in the supplied code:

- Organizer / Program manager / NGO / CSR / district viewer.
- Teacher / health ambassador.
- Counsellor / psychologist.
- Parent / guardian.
- Clinical professional / doctor.
- Peer supporter.
- College Super Admin vs College Sub-admin vs Teacher/Staff.
- Platform Super Admin.

`CollegeStaff` contains an email, password hash and `collegeId`; it has no role or permission-level column. `CollegeJwtStrategy` resolves all valid staff tokens to the same `role: 'college_staff'`. The registration method creates a staff contact for the college, but the supplied controllers do not provide staff-role creation or staff permission management.

### `/admin` caution

The frontend contains `/admin/*` page components and a `PlatformShell`, but `src/middleware.ts` explicitly marks Platform admin as deny-by-default. A request to `/admin/*` redirects an unauthenticated user to `/login`; a student-authenticated user is redirected to `/dashboard`. The supplied backend has no platform-admin controller/guard or platform-admin identity. These pages are not treated as implemented admin functionality in the diagrams.

## 4. Implemented journeys represented

### Student

- Self-service registration creates the student in the Independent pool and attempts to enrol the student in the first available/startable course, preferring the HIV course.
- Partner-college membership is established through college invitation CSV processing, not by email-domain auto-mapping.
- Invitation acceptance creates the student account against the inviting college (or uses the relevant invite-claim logic), enrols the student in the default course, and authenticates the student.
- The post-auth route checks privacy-contract acknowledgement, then language onboarding, then the student dashboard.
- Course progress is stored through lesson and module progress records. Completing all lessons in a module unlocks the next module's first lesson.
- The final HIV course assessment is gated until all course modules are complete. The service grades submitted answers, stores an aggregate attempt, permits retakes, and creates a certificate when the pass threshold is met and `certificateOnPass` is enabled.
- Students can view their certificates; public users can verify a certificate code.

### College Staff

- Public college pilot registration creates an inactive College and a CollegeStaff contact without a password.
- A platform operator runs `npm run activate-college -- --id=...` or `--domain=...`. This activates the college and issues the set-password email/token flow.
- Staff set a password and use email/password to sign in.
- The college console exposes overview, students, analytics, programmes, reports and invitations.
- Staff can upload invitations. The API records an upload job, starts processing inside the running NestJS process, creates/updates invitation records and sends invitations. The frontend can poll upload-job state and list/resend invitations.
- The student accepts the invitation through the public invite-accept path.

## 5. Product-document requirements deliberately excluded from diagrams

The following capabilities appear in `mvp-scope.md`, `product-overview.md` or `initial-plan.md`, but a corresponding implementation was not found in the supplied repositories. They are listed for scope control only; they are **not drawn as application workflows**:

| Document requirement | Why excluded from current diagrams |
|---|---|
| Phone OTP authentication | Supplied auth DTOs, controllers and frontend login forms use email/password. |
| Parental consent and guardian OTP | No parent identity, consent workflow or consent entity/controller was found in the supplied application code. |
| Program / NGO / CSR organiser dashboards | No program-manager identity, authentication flow or reporting API was found. |
| Teacher session plans, attendance and weekly session logging | No teacher role or session/attendance controller and persistence model was found. |
| Health screening / height / weight / Hb / vision records | No such health-record workflow or entity was found. |
| Teacher concern flags and student private help-request workflow to a counsellor | Current `/student/ask` is an anonymous question submission feature; it is not the documented safeguarding / triage case-management flow. |
| Counsellor queue, private clinical notes, referrals and supervision | No counsellor identity, case model or case-management endpoints were found. |
| Crisis escalation / POCSO incident protocol | Not represented as an implemented operational workflow in the supplied code. |
| School-level compliance dashboard and annual wellness report | The college console contains programme outcome reports and analytics, not the wider SC/CBSE/UGC compliance report workflow described in the product documents. |
| Offline-first/PWA sync for lessons, screening or attendance | No corresponding offline-sync workflow was identified in the supplied application code. |
| B2C consultations, teleconsultation, payments, clinician scheduling | No corresponding live module or route was found. |
| AI assistant / AI triage / AI therapist | Not part of the supplied running feature set. |
| Separate super-admin / sub-admin / teacher permission matrix | College staff are represented by one `college_staff` role; platform admin routes are blocked. |

Absence means no working implementation was found in the supplied repository snapshot; it does not imply that the feature cannot exist in a different branch or external service.

## 6. Key design gap for the founder's role discussion

The intended business model may ultimately need more roles, but the present code does not support the proposed role split. Do not label the existing College Staff login as a complete Organizer + Super Admin + Sub-admin + Teacher system.

Before implementing those roles, the product owner should decide:

1. Whether an **Organizer** is a platform employee, an NGO/program operator, or a tenant-level institution operator.
2. Whether an institution has one **College Admin** who can invite/manage multiple staff, and which staff permissions are delegated.
3. Whether **Teacher** users need class assignment and student-level capabilities distinct from the college-wide dashboard.
4. Whether an **Organizer/Program Manager** should see cross-college aggregate data only, and how tenant/program boundaries are represented.
5. Which operations are reserved for the true **Platform Super Admin**, including college activation, tenant provisioning and role assignment.

These are future domain decisions, not current system behaviour. They are intentionally captured here rather than invented in the UML diagrams.

## 7. Suggested order for the founder's role-design discussion

The current diagrams intentionally stop at Student and the single College Staff identity. To turn the broader business role concepts into implementable permissions, agree the role model in this order:

| Decision | Questions to settle before a future implementation | Current code status |
|---|---|---|
| Organizer | Is this an internal platform operator, an NGO/program manager, or a person who manages one or more institutions? Can they see individual student records or only aggregates? | No Organizer identity or console found. College activation is currently an operations CLI action. |
| College Super Admin | Is this the principal/college owner? Can they invite staff, assign roles, manage all college students and configure programmes? | One College Staff identity only; no elevated staff permissions. |
| Teacher / Sub-admin / Staff | Are teachers class-scoped while administrative staff are college-scoped? Which student fields can each role see or update? | No separate staff types, class assignment model or role-based guards found. |
| Student | Which self-service and learning actions are available? Is individual login required for all institutions or can invitation/QR/shared-device flows differ? | Student registration/invitation, email/password login, onboarding, course learning, assessment and certificates are implemented. |
| Platform Super Admin | Who provisions tenants, activates colleges, manages platform configuration and grants college-level roles? | No in-app platform-admin identity; current activation is a CLI script and `/admin/*` is blocked by middleware. |

Do not implement the future roles by merely renaming `college_staff`. The backend needs explicit role identifiers, tenant-scoped authorization checks and endpoint-level permissions before separate role journeys can be truthfully drawn as implemented.
