# System-Level Software Design Specification (SDS)
**Product:** Course Project Management System (CPMS) · Baseline for Deliverable 1

This document defines the whole-product architecture, data model, UI/API conventions, role/permission
matrix, authentication, and configuration/deployment plan. Per-feature detail is in the Sprint contracts.

---

## 1. Architecture and stack

A **modular monolith**: one backend process serving a REST API and one single-page frontend, backed by one
relational database. Three logical layers, not three servers.

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| **UI** | React (Vite) + TypeScript, React Router | Screens, forms, client-side validation for UX only, calls the API with the session cookie. Renders by role from `GET /api/me`. **Never the source of authorization.** |
| **API / application** | Node.js + Express + TypeScript | HTTP routing, request validation (zod), authentication middleware, **authorization guards**, domain services that enforce every Business Rule, error mapping. |
| **Domain services** | TypeScript modules inside the API process | All BR enforcement (cutoff, status derivation, ownership, immutability). Pure where possible, with time supplied by an **injectable clock** (NFR-09). |
| **Persistence** | PostgreSQL via Prisma ORM | Schema, constraints (unique/foreign-key), migrations, seed. The authoritative store; data survives restart (NFR-04). |

**Communication:** UI → API over HTTPS JSON. API → DB over the Prisma client. The browser holds only an
httpOnly session cookie (no domain data in local storage).

**Where business rules live:** in the domain services and reinforced by DB constraints. Examples: BR-02 and
BR-04 are both a service check **and** a DB unique index; BR-16 status is computed in a service and never
stored as user input; BR-01/BR-19 use the injectable clock in ICT.

```
Browser (React SPA)
   │  JSON over HTTPS, httpOnly session cookie
   ▼
Express API  ──auth middleware──▶ authorization guard ──▶ domain service ──▶ Prisma ──▶ PostgreSQL
                 (verify JWT,         (role + ownership       (BR enforcement,         (constraints,
                  load user from DB)   from server identity)   injectable clock)        migrations, seed)
```

## 2. Data model

Entities and the sprint that introduces them. All timestamps stored **UTC**; deadlines interpreted in ICT
for display and rule evaluation (BR-19).

### 2.1 Entities

**User** *(S1)* — a login identity with exactly one role.
`id` · `email` (unique, BR-14) · `passwordHash` (nullable; null ⇒ not activated, BR-15) · `name` ·
`role` (`STUDENT` | `SUPERVISOR`) · `status` (`ACTIVE` | `INVITED`) · `studentId` (unique, nullable; students only) · `createdAt`.

**Team** *(S1 seeded; created in S2)* — a named group owning one Project, with one Supervisor.
`id` · `name` (unique within offering, BR-13) · `supervisorId` → User(SUPERVISOR) · `createdAt`.

**Membership** *(S1 seeded; created in S2)* — a Student belongs to exactly one Team.
`id` · `userId` → User(STUDENT) (**unique**: one Team per Student) · `teamId` → Team · `createdAt`.

**Project** *(S1 seeded; created in S2)* — the work owned by one Team.
`id` · `name` · `description` · `teamId` → Team (**unique**: one Project per Team) · `createdAt`.

**Milestone** *(S1)* — deadline-bound expected work for one Project.
`id` · `projectId` → Project · `name` · `description` · `deadline` (timestamptz) ·
`gracePeriodHours` (int, 0–72, default 0, **CR-01 / BR-21**) · `createdById` → User(SUPERVISOR) · `createdAt`. **Unique `(projectId, name)`** (BR-04). Derived (not stored): `submissionCutoff = deadline + gracePeriodHours`.

**Submission** *(S1)* — the current submission for one Team/Milestone.
`id` · `milestoneId` → Milestone · `teamId` → Team · `title` · `description` · `link` ·
`firstSubmittedById` → User · `firstSubmittedAt` · `lastUpdatedById` → User · `lastUpdatedAt`.
**Unique `(milestoneId, teamId)`** (BR-02, NFR-10).

**Feedback** *(S1)* — one immutable supervisor response per Team/Milestone.
`id` · `milestoneId` → Milestone · `teamId` → Team · `submissionId` → Submission (BR-18) · `text` ·
`recordedById` → User(SUPERVISOR) · `recordedAt` · *(S2)* `revisionId` → SubmissionRevision (nullable; the revision
current when recorded, BR-18 extended). **Unique `(milestoneId, teamId)`** (BR-06).

**Invitation** *(S2, implemented)* — single-use activation request.
`id` · `email` · `name` · `teamId` → Team · `tokenHash` (SHA-256 of the token, unique; the token itself is never
stored) · `status` (`PENDING`|`ACCEPTED`|`REVOKED`; **`EXPIRED` is derived** from `expiresAt`, D-12) · `expiresAt`
(created + 48 h) · `createdById` → User(SUPERVISOR) · `createdAt` · `acceptedAt?` · `revokedAt?` · index `(email, status)`.

**SubmissionRevision** *(S2 — see migration M2)* — immutable numbered snapshot per submit.
`id` · `submissionId` → Submission · `revisionNumber` · `title` · `description` · `link` ·
`authoredById` → User · `authoredAt`. **Unique `(submissionId, revisionNumber)`**; newest = current, pointed to by
`Submission.currentRevisionId` (nullable, unique).

### 2.2 Relationships (text ER)

```
User(SUPERVISOR) 1───* Team 1───1 Project 1───* Milestone 1───* Submission 1───0..1 Feedback
                        │                                            │
User(STUDENT) *──1 Membership *───┘ (Team)             Submission 1───* SubmissionRevision (S2)
Team 1───* Invitation (S2)
```

- One Supervisor supervises many Teams; each Team has exactly one Supervisor and one Project.
- One Student has one Membership → one Team. One Team has many Students.
- One Project has many Milestones. One Milestone has at most one Submission **per Team** (here one owning Team) and at most one Feedback per Team.

### 2.3 Constraints enforced in the database

- `User.email` unique; `User.studentId` unique; (BR-14)
- `Team.name` unique; (BR-13)
- `Membership.userId` unique; (one Team per Student)
- `Project.teamId` unique; (one Project per Team)
- `Milestone (projectId, name)` unique; (BR-04)
- `Submission (milestoneId, teamId)` unique; (BR-02)
- `Feedback (milestoneId, teamId)` unique; (BR-06)
- *(S2)* `SubmissionRevision (submissionId, revisionNumber)` unique; `Submission.currentRevisionId` unique; `Invitation.tokenHash` unique.
- All FKs `ON DELETE RESTRICT` (nothing in the domain is hard-deleted; BR-07). Exception by design: F-13 deletes a
  `Membership` row before the Team's first Submission (BR-12); the User stays. *(S3)* F-15 deletes a `Milestone` row
  before the Team's first Submission (BR-08); a Milestone with a Submission cannot be deleted (409, and the FK restricts it).
- *(S2)* Row locks: saves of a Submission and recording Feedback take `SELECT … FOR UPDATE` on the Submission row
  (F-14, revision numbering and BR-18); activation claims an Invitation with a conditional `UPDATE … WHERE status = 'PENDING'`
  (single use under concurrency).
- *(S3)* **Team-row lock** (`src/services/locks.ts`, `SELECT … FOR NO KEY UPDATE` on `Team`). It is taken first by:
  - PUT submission;
  - Milestone edit/delete (F-15, BR-08);
  - Membership removal (F-13, BR-12, fixes TD-03).

  So "has the Team submitted yet?" and the write it guards are serialized. PUT re-checks, under the lock, that the
  Milestone still exists and that the caller is still a member (404 otherwise).
  - `FOR NO KEY UPDATE` rather than `FOR UPDATE`: it does not conflict with the `FOR KEY SHARE` that foreign-key
    inserts take. `FOR UPDATE` deadlocked Feedback racing a save (TEST-14-05b, PR #90).
  - Lock order: Team → Submission.

### 2.4 Database setup, migrations, seed

- **Migrations:** Prisma migrations, committed. Sprint-1 migration **M1** creates User, Team, Membership, Project, Milestone, Submission, Feedback with the constraints above.
- **M1b (CR-01, Lab 7):** `ALTER TABLE Milestone ADD COLUMN gracePeriodHours INTEGER NOT NULL DEFAULT 0`. Additive: existing Milestones get 0 (behavior unchanged), every historical Submission was saved before its deadline so its derived `late` is false, and rolling back to the previous application image is safe (it ignores the column).
- **M2 (Sprint 2, applied — `20261129000000_m2_invitations_revisions`, released in `v2.0.0-sprint2`):** enum `InvitationStatus`; tables `Invitation`, `SubmissionRevision`; nullable `Submission.currentRevisionId`, `Feedback.revisionId`; **backfill revision #1 per existing Submission** and link existing Feedback. Additive — verified locally (31/31) and on production after deploy (22/22 Submissions, 8/8 Feedback). The previous image runs on the migrated schema, so rollback is image-only.
- **Seed (F-03):** one Course offering context; ≥2 Supervisors; several Students; Teams with one Supervisor each; Memberships; one Project per Team; and per Project several Milestones including **two past-deadline Milestones** (A-06) — one with no Submission (→ Missed) and one with a Submission timestamped before its deadline (→ Awaiting Feedback) — plus future-deadline Milestones (→ Open/Submitted/Completed paths). Demo passwords are bcrypt-hashed in seed; their plaintext lives only in the private handoff. Seed is idempotent and reproducible.
- **Injectable clock:** the app is built by a `createApp({ clock })` factory; production passes the real clock, tests pass a fixed/controllable clock so BR-01 (cutoff) and BR-16 (status) are testable at the API level (NFR-09).

## 3. UI structure and conventions

### 3.1 Screens / navigation

| Screen | Who | Purpose |
|--------|-----|---------|
| Login | anonymous | email + password → session; redirect by role |
| Student · Project dashboard | Student | the Student's one Project, its Milestones with status (F-08) |
| Student · Milestone detail | Student | Submission form (create/overwrite before the submission cutoff; banner during the grace window, CR-01), current Submission with **Late** badge, Feedback (read) |
| Supervisor · Projects list | Supervisor | assigned Projects (FR-10, F-08); "New project" form (F-12) |
| Supervisor · Project detail | Supervisor | Milestones + "Create Milestone" incl. grace-period field (F-04); each Milestone's status |
| Supervisor · Milestone detail | Supervisor | read-only Submission with **Late** badge and cutoff, "Record Feedback" (F-06); *(S3)* **Edit milestone** form / **Delete milestone** (confirm) while unlocked, else "Locked — the team has submitted" (F-15) |
| *(S2)* Student & Supervisor · Milestone detail → **Revision history** card | both | numbered revisions, author, time, Late, current marker; "Feedback on revision #n" (F-14) |
| *(S2)* Supervisor · **Projects** → "New project" form | Supervisor | Project + new Team (F-12) |
| *(S2)* Supervisor · **Teams** `/teams` | Supervisor | create Team (F-11), members, **Locked** badge, **Remove** member (F-13), create Project for a Team without one |
| *(S2)* Supervisor · **Invitations** `/invitations` | Supervisor | create/revoke invitations; **activation link shown once with Copy**; list = audit log (F-09) |
| *(S2)* **Activate account** `/activate?token=` | anonymous (token) | set password → account ACTIVE + Membership (F-10) |
| *(S3)* Supervisor · **Progress board** `/board` | Supervisor | cross-project rows with Project/Team/Status filters (F-16); **Summary** card with five status tiles and a Missed list linking to each Milestone (F-17) |

Supervisor header navigation: Projects · Teams · Invitations · Board (wraps on phones, #42 layout tests).

### 3.2 Shared UI behavior

- **Validation:** inline, client-side for UX only; the server re-validates and is authoritative (NFR-08).
- **Loading / empty / error states:** every data view shows a loading state, an explicit empty state (e.g. "No milestones yet"), and a readable error state mapped from the API error shape.
- **Role rendering:** the SPA renders controls by role from `GET /api/me`, but hiding a control is **never** the protection — the backend rejects the operation regardless (BR-17).
- **Time display:** deadlines shown in ICT with an explicit "(ICT)" label.

## 4. API conventions

- Base path `/api`. JSON request/response. Auth via the httpOnly session cookie.
- **Methods/paths (Sprint 1):**
  - `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/me`
  - `GET /api/projects` (role-scoped) · `GET /api/projects/:id` · `GET /api/projects/:id/progress`
  - `POST /api/projects/:id/milestones` · `GET /api/projects/:id/milestones` · `GET /api/milestones/:id`
  - `PUT /api/milestones/:id/submission` (create/overwrite, idempotent upsert) · `GET /api/milestones/:id/submission`
  - `POST /api/milestones/:id/feedback` · `GET /api/milestones/:id/feedback`
  - *(S2, implemented)* `POST /api/invitations` · `GET /api/invitations[?teamId=]` · `DELETE /api/invitations/:id` · `POST /api/activate` (public) · `POST /api/teams` · `GET /api/teams` · `POST /api/projects` · `DELETE /api/memberships/:id` · `GET /api/milestones/:id/revisions`
  - *(S3, implemented)* `GET /api/board?projectId=&teamId=&status=` (F-16) · `PATCH /api/milestones/:id` (partial edit of name, description, deadline, gracePeriodHours) and `DELETE /api/milestones/:id` (F-15) · `GET /api/board/summary` (F-17)
  - *(S3)* new error code: `MILESTONE_LOCKED` (409). Every API route and its expected status per role is pinned by `tests/api/route-authz.test.ts` (TEST-R-INV fails if a route is added without a row)
  - *(S2)* new error codes: `EMAIL_DOMAIN` (422), `INVITATION_INVALID` (422), `ALREADY_IN_TEAM` (409), `ACCOUNT_EXISTS` (409), `INVITATION_NOT_PENDING` (409), `MEMBERSHIP_LOCKED` (409)
- **Success shapes:** `200`/`201` with the resource JSON. `PUT submission` returns the current Submission.
- **Error shape (uniform):** `{ "error": { "code": "<MACHINE_CODE>", "message": "<human text>" } }` with codes such as `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `VALIDATION` (422), `CONFLICT` (409), `CUTOFF_PASSED` (422), `NO_SUBMISSION` (422), `FEEDBACK_RECORDED` (409). Errors never leak another team's data (NFR-01).
- **Ownership on reads:** a request for a resource the caller may not access returns `404` (not "exists but forbidden") where leaking existence would itself be disclosure; role violations on writes return `403`. (Chosen convention; applied consistently.)

## 5. Role / permission matrix

Access is enforced on the backend from the server session identity (BR-17). "own" = the caller's Team;
"assigned" = a Team the Supervisor supervises.

| Operation | Anonymous | Student (own) | Student (other team) | Supervisor (assigned) | Supervisor (other) |
|-----------|:--:|:--:|:--:|:--:|:--:|
| `POST /auth/login` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /me` | ❌401 | ✅ | ✅ | ✅ | ✅ |
| View own/assigned Project & Milestones | ❌401 | ✅ | ❌404 | ✅ | ❌404 |
| Create Milestone | ❌401 | ❌403 | ❌403 | ✅ | ❌404 |
| Create/overwrite Submission | ❌401 | ✅ | ❌404 | ❌403 | ❌403 |
| View Submission | ❌401 | ✅ | ❌404 | ✅ (read-only) | ❌404 |
| Record Feedback | ❌401 | ❌403 | ❌403 | ✅ | ❌404 |
| View Feedback | ❌401 | ✅ | ❌404 | ✅ | ❌404 |
| *(S2)* Create/list/revoke Invitation | ❌401 | ❌403 | ❌403 | ✅ (own Team) | ❌404 |
| *(S2)* Activate account (`/api/activate`) | ✅ token | ✅ token | ✅ token | ✅ token | ✅ token |
| *(S2)* Create Team / list own Teams | ❌401 | ❌403 | ❌403 | ✅ (assigned to self) | — (sees only own) |
| *(S2)* Create Project (+Team, or own Team via `teamId`) | ❌401 | ❌403 | ❌403 | ✅ | ❌404 (other's `teamId`) |
| *(S2)* Remove Membership | ❌401 | ❌403 | ❌403 | ✅ (unlocked Team) | ❌404 |
| *(S2)* View revision history | ❌401 | ✅ | ❌404 | ✅ | ❌404 |
| *(S3)* Progress board | ❌401 | ❌403 | ❌403 | ✅ own Projects | ❌404 (other's filter id) |
| *(S3)* Summary `GET /board/summary` | ❌401 | ❌403 | ❌403 | ✅ own Projects only | — (sees only own) |
| *(S3)* Edit / delete Milestone | ❌401 | ❌403 | ❌403 | ✅ until first Submission, then 409 `MILESTONE_LOCKED` | ❌404 |

## 6. Authentication and session (see [ADR-0004](adr/0004-authentication-and-session.md))

- **Credential:** email + password; bcrypt hash (cost ≥ 10, NFR-03). `INVITED`/null-hash accounts cannot log in (BR-15).
- **Session token:** on login, a JWT (HS256, signed with `JWT_SECRET`; claims `sub`=userId, `role`, `exp`≈8h) is set in a cookie `httpOnly; SameSite=Lax; Secure (prod); Path=/`.
- **Per-request:** auth middleware verifies the JWT, then **loads the User from the DB by `sub`** and attaches the fresh role, status and membership — authorization is from this server identity, not client input (BR-17). Non-ACTIVE users are rejected.
- **current-user:** `GET /api/me` returns `{ id, name, email, role, teamId?, projectId? }`.
- **Logout:** `POST /api/auth/logout` clears the cookie. The stateless token remains valid until expiry (no denylist in Sprint 1) — a documented, accepted limitation mitigated by the short lifetime.
- **Onboarding (S2):** no public registration; entry is invitation activation only. SSO is the future path, isolated to the credential-check step.

## 7. Configuration and delivery design

### 7.1 Environment variables (no real secrets in Git)

| Variable | Purpose | Example (non-secret) |
|----------|---------|----------------------|
| `DATABASE_URL` | PostgreSQL connection | `postgresql://user:pass@db:5432/cpms` |
| `JWT_SECRET` | sign/verify session JWT | *(provided at deploy; never committed)* |
| `JWT_EXPIRES_IN` | token lifetime | `8h` |
| `COOKIE_SECURE` | Secure flag on session cookie | `true` in prod, `false` local |
| `UNIVERSITY_EMAIL_DOMAIN` | allowed invitation domain (BR-10) | `student.university.ac.th` |
| `PORT` | API port | `8080` |

Secrets are provided through the environment / a secret manager, documented by name only. `.env.example`
lists names with safe placeholders; real `.env` is gitignored.

### 7.2 Deployment (designed at D1, built in Lab 5, as used for the Final release)

- **Packaging:** Docker — one image for the API (serving the built SPA as static assets, or a second small static image), PostgreSQL as a managed/containerized DB with a durable volume. Three logical layers do not require three containers.
- **GCP target:** containerized API on Cloud Run (stateless — the JWT-cookie session needs no session store, which is why it suits horizontal scaling), PostgreSQL on Cloud SQL with persistent storage so data survives restart/redeploy (NFR-04).
- **CI/CD (Lab 5):** PR runs build + automated tests as a required check; a failed required check blocks the normal merge/release path; accepted releases deploy from `main` through a repeatable pipeline with a documented manual approval.
- **Config at deploy:** environment variables / secret manager; migrations run as a release step; seed runs for demo environments only.
- **As built:**
  - The *Deploy demo* workflow runs on every merge into `main`. It re-runs the tests and builds the image tagged with the commit SHA.
  - The migration job runs (`s87d9c6b4-migrate`). If it fails, the service is not touched.
  - Otherwise Cloud Run service `s87d9c6b4` moves to the new revision with 100 % of the traffic.
  - **Rollback** = run the workflow by hand with `image_tag` = an earlier commit SHA (see `docs/labs/lab-05/deployment.md`).
- **Operational risk:** the course portal can pause the Cloud SQL instance to save cost. Data is kept, but `/api/ready`, logins and the migration job fail until the database is restarted from the portal. This happened on 9 Dec: the first RC deploy attempt failed, and attempt 2 succeeded after the restart.

## 8. Diagrams

The text ER (§2.2), the architecture flow (§1) and the status state machine (in
[`docs/sprints/sprint-1/F-07-milestone-status.md`](sprints/sprint-1/F-07-milestone-status.md)) are the
design diagrams for this baseline. No fixed UML quota is required; more diagrams will be added only where
they clarify a decision.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-07 | team | Initial System-Level SDS. |
| 0.2 | 2026-11-07 | team | Added `NO_SUBMISSION`/`FEEDBACK_RECORDED` error codes; seed now has two past-deadline Milestones; documented the `createApp({ clock })` factory. |
| 0.3 | 2026-11-28 | team | **CR-01 (#49):** `Milestone.gracePeriodHours` + derived `submissionCutoff`; migration M1b; UI screen notes (grace field, banner, Late badge). Role/permission matrix unchanged. |
| 0.4 | 2026-11-29 | team (#76) | **Deliverable 2:** Invitation entity as built (`name`, `revokedAt`, derived EXPIRED, hashed token); `Feedback.revisionId`; S2 constraints and row locks; M2 applied with backfill evidence; implemented S2/S3 screens, routes, error codes; permission matrix rows per new operation. |
| 0.4.1 | 2026-11-29 | team (#76) | Review of PR #78: Projects-list screen cited F-10 (activation) instead of FR-10 / F-08 (error since v0.1). |
| 0.5 | 2026-12-10 | Frame (with AI assistance) (#87) | **Final (RC):** F-15/F-17 routes, screens and permission rows as built; `MILESTONE_LOCKED`; Team-row lock design (FOR NO KEY UPDATE, lock order); Milestone delete exception; deployment as built incl. migration gate, rollback and DB-pause risk. |
