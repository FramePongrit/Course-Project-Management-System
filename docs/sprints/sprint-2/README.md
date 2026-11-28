# Sprint 2 Engineering Contracts — Index
**Product:** CPMS · Deliverable 2 · Sprint 2 "Core expansion" · Release target `v2.0.0-sprint2` on `main`

Each contract below holds the Feature SDS (behavior, workflow, rules, permissions), the UI/API/data spec, the
numbered Acceptance Criteria (AC), the Software Test Specification (STS) and the feature Definition of Done.
They were written and reviewed **before implementation** (Issue [#62](https://github.com/FramePongrit/Course-Project-Management-System/issues/62));
later changes are added as new rows in each revision history, never by rewriting earlier text.

| Feature | Contract | Realizes | AC | Tests | Issue | Owner |
|---------|----------|----------|----|-------|-------|-------|
| F-09 Supervisor Invitation | [F-09-invitation.md](F-09-invitation.md) | FR-04, FR-05, BR-09, BR-10, BR-11 | AC-09-01…10 | TEST-09-01…10 | [#64](https://github.com/FramePongrit/Course-Project-Management-System/issues/64) | Frame |
| F-10 Student activation | [F-10-activation.md](F-10-activation.md) | FR-06, BR-09, BR-11, BR-14, BR-15, NFR-03 | AC-10-01…09 | TEST-10-01…09 | [#64](https://github.com/FramePongrit/Course-Project-Management-System/issues/64) | Frame |
| F-11 Team creation | [F-11-team-creation.md](F-11-team-creation.md) | FR-07, FR-10, BR-13 | AC-11-01…06 | TEST-11-01…06 | [#65](https://github.com/FramePongrit/Course-Project-Management-System/issues/65) | Supanut |
| F-12 Project + Team creation | [F-12-project-creation.md](F-12-project-creation.md) | FR-08, BR-13 | AC-12-01…07 | TEST-12-01…07 | [#65](https://github.com/FramePongrit/Course-Project-Management-System/issues/65) | Supanut |
| F-13 Membership management | [F-13-membership.md](F-13-membership.md) | FR-09, BR-12, BR-17 | AC-13-01…06 | TEST-13-01…06 | [#66](https://github.com/FramePongrit/Course-Project-Management-System/issues/66) | Supanut |
| F-14 Submission revisions (+ M2) | [F-14-submission-revisions.md](F-14-submission-revisions.md) | FR-17, BR-18, BR-07, NFR-10 | AC-14-01…09 | TEST-14-01…09 | [#63](https://github.com/FramePongrit/Course-Project-Management-System/issues/63) | Frame |

Order of work (dependencies): **M2 + F-14** and **F-11 → F-12** first (independent of each other);
**F-09 → F-10** need a Team; **F-13** needs Memberships (seed or F-10). The Sprint 3 workflow shown at this
checkpoint is **F-16** ([sprint-3 index](../sprint-3/README.md)).

## Migration M2 (additive — no Sprint-1 table is restructured)

| Change | Detail |
|--------|--------|
| new enum `InvitationStatus` | `PENDING`, `ACCEPTED`, `REVOKED` (`EXPIRED` is **derived** from `expiresAt`, never stored) |
| new table `Invitation` | `id`, `email`, `name`, `teamId`→Team, `tokenHash` (unique), `status`, `expiresAt`, `createdById`→User, `createdAt`, `acceptedAt?`, `revokedAt?` · index `(email, status)` |
| new table `SubmissionRevision` | `id`, `submissionId`→Submission, `revisionNumber`, `title`, `description`, `link`, `authoredById`→User, `authoredAt` · **unique `(submissionId, revisionNumber)`** |
| `Submission.currentRevisionId` | new **nullable** unique FK → SubmissionRevision |
| `Feedback.revisionId` | new **nullable** FK → SubmissionRevision (BR-18 extended to the current revision) |
| backfill | one revision #1 per existing Submission (content, `authoredById = lastUpdatedById`, `authoredAt = lastUpdatedAt`); `currentRevisionId` set; each existing Feedback linked to that revision |

Because every new column is nullable and nothing is dropped or renamed, the previous release (Lab 7 revision)
keeps working against the migrated database, and a rollback of the application image needs no down-migration.
*(System-SDS v0.x listed Invitation without `name`/`revokedAt`; they are added here — see revision history.)*

## New / changed API (summary — details in each contract)

| Method | Path | Role | Feature |
|--------|------|------|---------|
| POST | `/api/invitations` | Supervisor (assigned Team) | F-09 |
| GET | `/api/invitations?teamId=` | Supervisor | F-09 |
| DELETE | `/api/invitations/:id` | Supervisor (assigned Team) | F-09 (revoke) |
| POST | `/api/activate` | anonymous (token) | F-10 |
| POST | `/api/teams` · GET `/api/teams` | Supervisor | F-11 |
| POST | `/api/projects` | Supervisor | F-12 |
| DELETE | `/api/memberships/:id` | Supervisor (assigned Team) | F-13 |
| GET | `/api/milestones/:id/revisions` | Team member / assigned Supervisor | F-14 |
| PUT | `/api/milestones/:id/submission` *(changed)* | Student (own Team) | F-14 — also writes a revision |

New error codes: `EMAIL_DOMAIN` (422), `ALREADY_IN_TEAM` (409), `ACCOUNT_EXISTS` (409), `INVITATION_INVALID` (422),
`INVITATION_NOT_PENDING` (409), `MEMBERSHIP_LOCKED` (409). Uniform error shape and 401/403/404 conventions are
unchanged from [system-sds.md §4](../../system-sds.md).

## Test levels and tooling (unchanged from Sprint 1)
Unit (Vitest, injectable `FixedClock`) · API/DB integration (Supertest against real PostgreSQL via Prisma) ·
selected E2E (Playwright). Every test creates its own uniquely-named data (`Date.now()` suffix) because the
test database is not reset between runs. **New E2E journey TEST-E2E-03:** Supervisor creates a Project+Team →
invites a student → the invitee activates and logs in → sees the new Project (F-12, F-09, F-10).

## Definition of Done (Sprint 2)
The Product DoD of [Sprint 1](../sprint-1/README.md#product-definition-of-done-applies-to-every-sprint-1-feature)
applies unchanged, with the branch base changed to **`sprint-02`** (feature branch `NN-<slug>` off `sprint-02`,
teammate-reviewed PR into `sprint-02`, release PR `sprint-02` → `main`, merge commits only). In addition:
1. Every AC of the feature maps to ≥ 1 executed, passing automated test (or a recorded manual check where the contract says so).
2. Sprint 1 regression (all existing unit/API/E2E tests) is green on the PR head.
3. The PR body records the RED commit (tests failing for the right reason) and the GREEN commit.
4. New routes have a 401 (anonymous) and a 403/404 (wrong role / not owner) test.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Sprint 2 contract index, M2 detail, API summary, Sprint 2 DoD. |
| 0.2 | 2026-11-29 | team | After review of PR #68: F-10 gains AC-10-09/TEST-10-09; F-16 rows gain `gracePeriodHours`. |
