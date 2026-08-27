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

## Quality gates (production)

AwareCampus is live — every push/PR must stay green.

| When | What |
| --- | --- |
| **Pre-commit** (Husky) | Secret scan + lint-staged (ESLint/Prettier on staged `.ts`) |
| **Pre-push** (Husky) | `lint:check` + `nest build` + unit tests |
| **PR CI** (GitHub Actions) | Secretlint + lint + build + unit + `npm audit` (prod, high+) |

```bash
npm run lint:check
npm run quality:prepush   # same suite as pre-push
npm run secrets:check     # staged-file secret scan
```

After `npm install`, Husky hooks install via `prepare`. Do not use `--no-verify` to skip gates on production work.

### Onboarding (Nilanchal & new BE engineers)

1. `cp .env.example .env` → Postgres → `npm install` → `npm run start:dev`
2. Open Swagger when available on your branch: `http://localhost:3001/api/docs`
3. Before push: hooks run automatically; if something fails, fix it — CI will re-check on the PR
4. Ship via feature branch → PR → required checks → merge to `main` (never push `main` directly)

## Tests

```bash
npm test           # unit tests (services, controllers, utils)
npm run test:e2e   # HTTP contract tests for auth/onboarding/dashboard
npm run test:milestone
```

Auth + onboarding + dashboard + lessons coverage. Run `npm run test:milestone`.
