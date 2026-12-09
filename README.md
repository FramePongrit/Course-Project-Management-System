# Course-Project-Management-System (CPMS)

CPE 334 group project — **Theme 6: Course Project Management System**. A course-supervision product where
student **Teams** submit milestone work and receive **Supervisor** feedback, built over three sprints.

**Stack:** React (Vite, TS) · Node/Express (TS) · PostgreSQL via Prisma · JWT-in-httpOnly-cookie auth.

## Engineering documents

| Document | Purpose |
|----------|---------|
| [CONTEXT.md](CONTEXT.md) | Ubiquitous-language glossary (normative) |
| [docs/srs.md](docs/srs.md) | SRS — actors, scope/exclusions, FR/BR/NFR, assumptions, decisions |
| [docs/features.md](docs/features.md) | Feature inventory (F-01…F-17, F-R) with sprint allocation and final status |
| [docs/traceability.md](docs/traceability.md) | Requirement → feature → sprint → AC → actual test → result/version matrix |
| [docs/system-sds.md](docs/system-sds.md) | System-level design: architecture, data model, API, role matrix, auth, deployment |
| [docs/sprints/plan.md](docs/sprints/plan.md) | Three-sprint plan |
| [docs/sprints/sprint-1/](docs/sprints/sprint-1/), [sprint-2/](docs/sprints/sprint-2/), [sprint-3/](docs/sprints/sprint-3/) | Feature contracts per sprint (SDS + AC + STS + DoD); sprint-3 README holds the Sprint 3 work plan |
| [docs/final/](docs/final/) | Final delivery: UAT handoff and results, UI-states checklist (375 px screenshots), security hygiene |
| [docs/labs/lab-05/deployment.md](docs/labs/lab-05/deployment.md) | Environment variables, GCP resources, release and rollback procedure |
| [docs/adr/](docs/adr/) | Architecture Decision Records (0001–0004) |

## Setup, build, test

### 1. Prerequisites
- **Node.js** >= 20.x (CI and the Docker image use Node 22)
- **PostgreSQL** 16 reachable through `DATABASE_URL`. If you have no local PostgreSQL, Docker is enough. This is how
  the team runs the tests locally (the `db` service in `docker-compose.yml` is not published to the host, so use this instead):
  ```bash
  docker run -d --name cpms-test-db -e POSTGRES_USER=cpms -e POSTGRES_PASSWORD=cpms-local -e POSTGRES_DB=cpms \
    -p 5433:5432 postgres:16-alpine
  # then in .env (or exported in the shell):
  # DATABASE_URL="postgresql://cpms:cpms-local@localhost:5433/cpms?schema=public"
  ```
  Next time, `docker start cpms-test-db` is enough.

### 2. Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Every variable is documented in [.env.example](.env.example) (placeholders only) and in the
variable table of [docs/labs/lab-05/deployment.md](docs/labs/lab-05/deployment.md). Set at least
`DATABASE_URL` and `DEMO_USER_PASSWORD` (choose any local value). Never commit `.env`.

### 3. Install Dependencies
```bash
npm install
npx prisma generate
```

### 4. Database Migration & Seed
Run Prisma migrations and populate seed data:
```bash
npx prisma migrate deploy        # applies the 3 migrations (M1, CR-01 grace period, M2)
npm run prisma:seed
```
(`npx prisma migrate dev` also works on a throw-away local database.)

The seed is **safe by default**: if the database already has users it does nothing, so it can run on
every deploy without erasing data. To wipe and reseed a **local** database, run it with
`SEED_RESET=true` (never in the cloud).

#### Demo Seeded Accounts (Local Handoff)
All seeded demo accounts use the password in your `DEMO_USER_PASSWORD` environment variable. The
password is never stored in the code; share the cloud value with testers privately.

| Role | Name | Email | Associated Team / Project |
|------|------|-------|---------------------------|
| **Supervisor** | Prof. Somchai | `prof.somchai@university.ac.th` | Team Alpha (Course Project Management System) |
| **Supervisor** | Dr. Ann | `dr.ann@university.ac.th` | Team Beta (Smart Campus Transit) |
| **Student** | Alice Wong (STU001) | `alice@student.university.ac.th` | Team Alpha |
| **Student** | Bob Smith (STU002) | `bob@student.university.ac.th` | Team Alpha |
| **Student** | Charlie Brown (STU003) | `charlie@student.university.ac.th` | Team Beta |
| **Student (Invited)** | Dave Miller (STU004) | `dave@student.university.ac.th` | Unactivated (no password, for BR-15) |

### 5. Running the Application
To run both backend and frontend concurrently in development mode:
```bash
npm run dev
```
- Frontend UI: `http://localhost:3000` (or `http://localhost:8080` in production)
- Backend REST API: `http://localhost:8080/api`

To build and start production server:
```bash
npm run build
npm run start
```

### 6. Running Automated Tests
The API tests and E2E journeys need the seeded database and `DEMO_USER_PASSWORD` in `.env`.

Run unit and API integration test suites (Vitest + Supertest):
```bash
SEED_RESET=true npm run prisma:seed   # fresh demo data (local only)
npm test
```

Run UI / End-to-End test journeys (Playwright: Sprint 1–3 journeys, layout, 375 px UI states):
```bash
npx playwright install chromium      # once
SEED_RESET=true npm run prisma:seed  # reseed first: the API tests add data the layout checks do not expect
CI=1 npm run test:e2e                # CI=1 uses Playwright's Chromium instead of an installed Chrome
```

Measure read-endpoint performance (NFR-05, p95 < 300 ms; 100 requests per endpoint on the seeded data):
```bash
npm run perf
```

### 7. Running with Docker
Build and run the database, migration/seed job and app in containers. Only a `.env` made from
`.env.example` is needed; set `JWT_SECRET` to a random value first (the container runs with
`NODE_ENV=production` and refuses to start without one):
```bash
cp .env.example .env      # then edit JWT_SECRET and the placeholder passwords
docker compose up --build
```
Open `http://localhost:8080`. Data is kept in the `postgres_data` volume across
`docker compose down` / `up`; `docker compose down -v` deletes it.

## Release

Releases on `main` (tags): `v1.0.0-sprint1` · `v1.1.0-lab7` · `v2.0.0-sprint2` · `v2.1.0-d2` · `v3.0.0-rc1`
(Final release candidate, independent UAT 10/10 accepted). The Final release is tagged `v3.0.0`.

Since Lab 5 every merge into `main` is a release: the `main-protection` ruleset requires a reviewed PR and
the `test-and-docker` CI check, and the *Deploy demo* workflow deploys to Google Cloud Run.
Live: https://s87d9c6b4-4d7hbszvwq-as.a.run.app. Release procedure, environment variables and GCP resources:
[docs/labs/lab-05/deployment.md](docs/labs/lab-05/deployment.md).

**Operational note:** the course cloud portal may pause the team's Cloud SQL database to save cost. Then
`/api/ready` reports `unavailable`, login returns 500, and the migrate job of a deploy fails, while the service
itself stays untouched. The data is kept. Restart the database from the portal before deploying or testing.
