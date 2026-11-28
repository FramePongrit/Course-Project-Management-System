# Lab 7 — CR-01: per-Milestone late-submission grace period

Issue: [#49](https://github.com/FramePongrit/Course-Project-Management-System/issues/49) · Decision **D-10** · Contract revisions: SRS 0.5, F-04 0.2, F-05 0.3, F-07 0.3, F-08 0.2, System SDS 0.3, Traceability 0.3, CONTEXT.md · Date: 2026-11-28 (ICT)

Approval: the instructor's Lab 7 announcement removes the instructor/TA approval step; the change is agreed and approved by the team (`@FramePongrit`, `@Beethoven190`) in #49.

## 1. Versions

| Role | Version |
|---|---|
| Accepted Sprint 1 baseline (old behavior) | tag `v1.0.0-sprint1` → `44f9470`; accepted again in Lab 6 at `main` @ `aa27be0`, Cloud Run `s87d9c6b4-00010-5tn` |
| Actual pre-change implementation | `sprint-01` = `main` @ `aa27be0` (no intervening development) |
| Rule code being modified | `isBeforeCutoff()` (`src/services/rules.ts`), `deriveStatus()` (`src/services/status.ts`), submission/milestone routes |

## 2. Old → new

| | Old (accepted Sprint 1) | New (CR-01) |
|---|---|---|
| BR-01 cutoff | reject when `now ≥ deadline` | reject when `now ≥ deadline + gracePeriodHours` |
| BR-05 Missed | deadline passed, no Submission | **cutoff** passed, no Submission |
| BR-16 `past` | `now ≥ deadline` | `now ≥ submissionCutoff` |
| Milestone creation (FR-11) | `{ name, description, deadline }` | + optional `gracePeriodHours` 0–72 (BR-21) |
| Submission response | no lateness info | + derived `late` = `lastUpdatedAt ≥ deadline` (BR-22) |
| Unchanged | BR-02, BR-03, BR-04, BR-06, BR-07, BR-08, BR-17, BR-19, BR-20 | |

## 3. Impact table

| Req | Feature | SRS / SDS sections | AC | STS tests | Code modules |
|---|---|---|---|---|---|
| FR-11, BR-21 | F-04 | SRS §4/§5; F-04 §1–§4; System SDS §2.1, §2.4 (M1b) | AC-04-07, -08, -09 | TEST-04-07, -08, -09 | `prisma/schema.prisma` + migration, `src/routes/projects.ts` (POST schema), client `api.ts` (`createMilestone` payload type), `SupervisorProjectDetail.tsx`, `StudentDashboard.tsx` (cutoff next to the deadline), `types.ts` |
| FR-15, BR-01, BR-22 | F-05 | SRS §4/§5; F-05 §1–§4; System SDS §3.1 | AC-05-03 (rev), AC-05-11, -12 | TEST-05-03 (unchanged), TEST-05-12, -13 | `src/services/rules.ts`, `src/routes/milestones.ts` (PUT, GET submission, GET milestone), `src/routes/projects.ts` (the Submission embedded in GET `/:id/progress`), client `StudentMilestoneDetail.tsx`, `SupervisorMilestoneDetail.tsx` |
| BR-20 (preserved) | F-05/F-06 | F-05 BR-20 | AC-05-10, AC-05-13 | TEST-05-11, TEST-05-14 | `src/routes/milestones.ts` (feedback check order unchanged) |
| BR-05, BR-16 | F-07 | SRS §5; F-07 §1–§4 | AC-07-01..07 (unchanged), AC-07-08, -09 | TEST-07-01..07 (unchanged), TEST-07-08, -09 | `src/services/status.ts` |
| FR-21 | F-08 | F-08 §2 API | AC-08-01, -02 (unchanged) | TEST-08-01, -02 (unchanged) | `src/routes/projects.ts` (list, progress) |
| BR-17 (preserved) | F-02 | F-02 | AC-05-06, -07 | TEST-05-06, -07, TEST-05-15 | unchanged middleware |

### Impact considerations

| Aspect | Assessment |
|---|---|
| Callers / dependencies | `isBeforeCutoff` called once (`milestones.ts` PUT); `deriveStatus` called 3× (`milestones.ts` GET `/:id`; `projects.ts` GET `/:id/milestones` and GET `/:id/progress`); both get an **optional** grace argument defaulting to 0, so all existing call sites and tests stay valid |
| UI/API validation | POST validates `gracePeriodHours` (integer, 0–72, number only); submission PUT unchanged except the cutoff; UI field mirrors the range but the server is authoritative (NFR-08) |
| Roles / ownership | Only the assigned Supervisor can create a Milestone, so only they can set the grace period; students cannot set or change it; submit access unchanged inside the grace window (403 supervisor, 404 other team) |
| Endpoints that serialize a Submission | four, all must carry the derived `late`: PUT `/api/milestones/:id/submission`, GET `/api/milestones/:id/submission`, GET `/api/milestones/:id`, and the `submission` embedded in GET `/api/projects/:id/progress` (added after the teammate's review of PR #50) |
| Persistence | one additive column `gracePeriodHours INT NOT NULL DEFAULT 0` (M1b); `late` and `submissionCutoff` are derived, not stored |
| Historical data | existing Milestones get grace 0 → identical behavior; every historical Submission was saved before its deadline → `late = false` |
| Migration / rollback | additive, default 0; an older image ignores the column, so rolling back the Cloud Run revision is safe |
| Time / precision | all instants UTC; cutoff computed with integer hours × 3 600 000 ms (no floating point); boundaries tested at ±1 ms |
| Not applicable | invitations, teams, memberships, authentication, feedback content rules (BR-06, BR-18), Milestone edit/delete (F-15, Sprint 3): none read the deadline or the cutoff |

## 4. Behavior that must remain unchanged, and its guard

| Behavior | Guard (existing test, not modified) |
|---|---|
| Grace 0 ≡ old rule: reject at `deadline` exactly | TEST-05-03 (`tests/unit/rules.test.ts`, `tests/api/submissions.test.ts`) |
| Status derivation with grace 0 | TEST-07-01..07 (`tests/unit/status.test.ts`) |
| Seeded past-deadline Milestones still Missed / Awaiting Feedback | TEST-08-01 (`tests/api/progress.test.ts`) |
| Feedback freeze, single feedback, ownership and roles | TEST-05-11, TEST-06-*, TEST-05-06/07 |
| One current Submission, audit fields, validation | TEST-05-01/02/04/05 |
| Persistence | TEST-05-10 |

The full existing suite (64 tests at `aa27be0`) must pass with **no edits to existing test files**.

## 5. Work split, PR slices and review

Both students take part and review each other's work. To keep every pull request small and reviewable, the server and the UI are each delivered as several slices (one behavior per PR, each with its own RED then GREEN commits where it changes behavior). Owners are recorded here before implementation; the commits and PR reviews remain the evidence.

| Work | Owner | Reviewer | Tracker / PR |
|---|---|---|---|
| Change request, contract revision, impact table (Part A) | @FramePongrit | @Beethoven190 | #49, PR #50 |
| **S1** migration M1b + validate/store/expose `gracePeriodHours`, `submissionCutoff` (cutoff not yet applied) | @FramePongrit | @Beethoven190 | #51 |
| **S2** BR-01 on the cutoff: PUT accepts until the cutoff; BR-20 and access preserved | @FramePongrit | @Beethoven190 | #51 |
| **S3** BR-05/BR-16 status derived from the cutoff | @FramePongrit | @Beethoven190 | #51 |
| **S4** BR-22 `late` on every serialized Submission (4 endpoints) | @FramePongrit | @Beethoven190 | #51 |
| **U1** `api.ts` + `types.ts` + create-milestone form field + cutoff in the supervisor table and the student dashboard | @Beethoven190 | @FramePongrit | #52 |
| **U2** student milestone page: form open until the cutoff, grace banner | @Beethoven190 | @FramePongrit | #52 |
| **U3** Late badge on the student and supervisor milestone pages, cutoff on the supervisor page | @Beethoven190 | @FramePongrit | #52 |
| **U4** *(optional)* E2E journey `tests/e2e/grace.spec.ts` | @Beethoven190 | @FramePongrit | #52 |
| Release PR `sprint-01` → `main`, tag, deployment, post-deployment checks | @FramePongrit | @Beethoven190 | release PR (`Closes #49`) |
| Metrics, readiness checklist, retrospective, report (Parts C, D) | both | each other | report PDF |

Slice PRs are tracked as checklist items in #51/#52 (`Refs #51 (S2), #49`), not as extra issues. Merge order: S1 → (S2 ∥ S3) → S4; U1 → U2 → U3 → U4; all into `sprint-01`, then one release PR. Pair work or help on someone else's branch will be named in the report's contribution table.

## 6. Review before implementation

This contract revision is a docs-only pull request into `sprint-01`; the teammate review is recorded on that PR **before** the test and implementation commits (#49 sequence: contract PR → RED → GREEN).
