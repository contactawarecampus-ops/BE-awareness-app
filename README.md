# AwareCampus API

NestJS backend for the AwareCampus student awareness programme platform.

## Stack

- NestJS 11
- TypeORM + PostgreSQL
- `@nestjs/config` for env

## Setup

```bash
cp .env.example .env
# create DB: createdb awarecampus  (or via psql)
npm install
npm run start:dev
```

## Test routes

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

Default port: **3001** (see `.env`).

## Tests

```bash
npm test           # unit tests (services, controllers, utils)
npm run test:e2e   # HTTP contract tests for auth/onboarding/dashboard
npm run test:milestone
```

Auth + onboarding + dashboard + lessons coverage. Run `npm run test:milestone`.
