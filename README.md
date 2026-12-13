# AwareCampus API

NestJS backend for the AwareCampus student awareness programme platform.

## Stack

- NestJS 11
- TypeORM + PostgreSQL
- `@nestjs/config` for env
- OpenAPI / Swagger UI (`@nestjs/swagger`)

## Setup

```bash
cp .env.example .env
# create DB: createdb awarecampus  (or via psql)
npm install
npm run start:dev
```

Default port: **3001** (see `.env`).

## Swagger / OpenAPI (for Nilanchal & new BE engineers)

Interactive docs (request schemas, Try it out, Bearer auth):

**http://localhost:3001/api/docs**

Enabled automatically when `NODE_ENV !== production`. To force-enable (e.g. staging):

```bash
SWAGGER_ENABLED=true
```

### Quick start in Swagger

1. **Student path:** `POST /api/auth/login` → copy `accessToken` → Authorize with **student-jwt**.
2. **College staff path:** `POST /api/college/auth/login` → Authorize with **college-jwt**.
3. Student and staff tokens look alike (`Authorization: Bearer …`) but are **not interchangeable**.

Tags: `health`, `auth`, `student`, `college`, `contact`, `public`.

## Sample routes

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/auth/college-lookup?email=` | Partner-college email check |
| `POST` | `/api/auth/register` | Create student (privacy checkbox) |
| `POST` | `/api/auth/login` | Student login |
| `GET` | `/api/auth/me` | Current student + onboarding flags (JWT) |
| `PATCH` | `/api/student/preferences` | Privacy contract + language/dept/year (JWT) |
| `GET` | `/api/student/courses` | Awareness Hub catalogue (courses) |
| `GET` | `/api/student/lessons/:slug` | Lesson content + module nav (JWT) |
| `POST` | `/api/student/lessons/:slug/complete` | Complete lesson + unlock next (JWT) |
| `POST` | `/api/contact` | Public contact form |

## Lint (required before push)

```bash
npm run lint:check   # fail on ESLint issues (no auto-fix)
npm run lint         # auto-fix what ESLint can
```

Husky runs `npm run lint:check` on **every `git push`**. Fix lint errors before pushing.

## Tests

```bash
npm test           # unit tests (services, controllers, utils)
npm run test:e2e   # HTTP contract tests for auth/onboarding/dashboard
npm run test:milestone
```

Auth + onboarding + dashboard + lessons coverage. Run `npm run test:milestone`.

### Super admin dashboard

Set `SUPER_ADMIN_STAFF_IDS` on the API to a comma-separated list of trusted internal
`college_staff.id` UUIDs and restart the service. Leave it empty to deny everyone.
Use dedicated staff accounts under an active internal institution. These accounts
retain ordinary staff access to their home institution. Remove an ID and restart
to revoke platform access even for existing sessions.

Open `/admin` on the web app and sign in through college staff login. The
read-only `GET /admin/dashboard` endpoint logs the staff ID and reports current
partner membership, all-time invitation records and distinct learners with
enrolments and certificates. It excludes the independent pool and returns
`null` for positive counts below five. No database migration is required.
