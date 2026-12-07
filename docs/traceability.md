# Requirements → Feature → Sprint → Verification → Result Traceability
**Product:** CPMS · Current baseline at **Deliverable 2** (29 Nov 2026)

One matrix for every baseline FR, BR and important NFR, including approved changes (CR-01, D-08…D-12).
Each row reads: requirement → feature / responsibility → sprint → AC (or NFR measure) → planned test (STS id in
the feature contract) → **actual test file** → **result and version**.

**Versions and runs used for results**
- **S2 release** = tag `v2.0.0-sprint2` = `ab52ceb` (PR #75). CI `test-and-docker` inside Deploy demo run
  [46180036828](https://github.com/FramePongrit/Course-Project-Management-System/actions/runs/46180036828): passed.
  Local run on the same tree: Vitest **147/147** (27 files), Playwright **9/9**, `tsc` clean
  (log `d2-evidence/sprint2-release-regression.txt`; one earlier run timed out TEST-14-05b, fixed by PR #74 before the release).
- **Prod** = post-deploy API checks on Cloud Run revision `s87d9c6b4-00012-56k` (2026-11-29 02:19 ICT): **32/32** (PD-xx ids, PR #75).
- **#77** = PR #77 (#61 wording, on `sprint-02`, E2E 11/11) — part of the D2 candidate, not of the S2 release.

Legend — **Impl**: ✅ implemented on `main` · ⏳ not implemented (planned). **Verified**: ✅ test executed and passed at
the version shown · ◐ covered only by a related test or a manual/inspection check (stated) · ⏳ planned, not run.
"Done" is never used for an unexecuted test.

Test files: `tests/unit/*.test.ts` (Vitest unit), `tests/api/*.test.ts` (Vitest + Supertest against PostgreSQL),
`tests/e2e/*.spec.ts` (Playwright).

## 1. Functional requirements

| Req | Feature | Spr | AC | Planned tests | Actual test file(s) | Impl | Verified (version) |
|-----|---------|:--:|----|---------------|---------------------|:--:|:--:|
| FR-01 Login | F-01 | 1 | AC-01-01…03, 07 | TEST-01-01…03, 07 | `api/auth.test.ts` | ✅ | ✅ S2 release |
| FR-02 Logout | F-01 | 1 | AC-01-06 | TEST-01-06 | `api/auth.test.ts` | ✅ | ✅ S2 release |
| FR-03 Current user | F-01 | 1 | AC-01-04, 05 | TEST-01-04, 05 | `api/auth.test.ts` | ✅ | ✅ S2 release |
| FR-04 Create Invitation | F-09 | 2 | AC-09-01…06b, 09, 10 | TEST-09-01…06b, 09, 10 | `api/invitations.test.ts`, `unit/invitations.test.ts`, `e2e/sprint2.spec.ts` (E2E-03) | ✅ | ✅ S2 release · Prod PD-33 |
| FR-05 Revoke Invitation | F-09 | 2 | AC-09-07, 08 | TEST-09-07, 08 | `api/invitations.test.ts` | ✅ | ✅ S2 release |
| FR-06 Activate account | F-10 | 2 | AC-10-01…09 | TEST-10-01…09, E2E-03 | `api/activation.test.ts`, `e2e/sprint2.spec.ts` | ✅ | ✅ S2 release · Prod PD-34…36 |
| FR-07 Create Team | F-11 | 2 | AC-11-01…05 | TEST-11-01…05 | `api/teams.test.ts` | ✅ | ✅ S2 release · Prod PD-31 |
| FR-08 Create Project + Team | F-12 | 2 | AC-12-01…07 | TEST-12-01…07 | `api/projects-create.test.ts` | ✅ | ✅ S2 release · Prod PD-30 |
| FR-09 Remove Membership | F-13 | 2 | AC-13-01…06 | TEST-13-01…06 | `api/memberships.test.ts` | ✅ | ✅ S2 release · Prod PD-51/52 |
| FR-10 View own / assigned | F-08, F-11 (+F-02) | 1/2 | AC-08-01, 02, 04 · AC-11-06 | TEST-08-01, 02, 04, TEST-FR-10 · TEST-11-06 | `api/progress.test.ts`, `api/teams.test.ts` | ✅ | ✅ S2 release |
| FR-11 Create Milestone *(+grace, CR-01)* | F-04 | 1 | AC-04-01, 04, 05, 07…09 | TEST-04-01, 04, 05, 07…09 | `api/milestones.test.ts`, `api/grace-create.test.ts` | ✅ | ✅ S2 release · Prod PD-10 |
| FR-12 View Milestones | F-04, F-08 | 1 | AC-08-01 | TEST-08-01 | `api/progress.test.ts` | ✅ | ✅ S2 release |
| FR-13 Edit Milestone | F-15 | 3 | AC-15-01, 03…07 | TEST-15-01, 03…07 | — (contract only) | ⏳ | ⏳ planned (target 6 Dec) |
| FR-14 Delete Milestone | F-15 | 3 | AC-15-02, 03, 07, 08 | TEST-15-02, 03, 07, 08 | — (contract only) | ⏳ | ⏳ planned (target 6 Dec) |
| FR-15 Submit / overwrite *(until cutoff, CR-01)* | F-05 | 1 | AC-05-01, 02, 09, 11 | TEST-05-01, 02, 09, 12 | `api/submissions.test.ts`, `api/grace-late.test.ts`, `e2e/sprint1.spec.ts` (E2E-01) | ✅ | ✅ S2 release · Prod PD-11/12 |
| FR-16 View Submission | F-05 | 1 | AC-05-09 | TEST-05-09 | `api/submissions.test.ts` | ✅ | ✅ S2 release |
| FR-17 Revision history | F-14 | 2 | AC-14-01…09 | TEST-14-01…09, 05b, U1 | `api/revisions.test.ts`, `unit/revisions.test.ts` | ✅ | ✅ S2 release (TEST-14-09: migration check local + Prod PD-01…03) |
| FR-18 Record Feedback | F-06 | 1 | AC-06-01, 02 | TEST-06-01, 02 | `api/feedback.test.ts`, `e2e/sprint1.spec.ts` (E2E-02) | ✅ | ✅ S2 release · Prod PD-15 |
| FR-19 View Feedback | F-06 | 1 | AC-06-07 | TEST-06-07 | `api/feedback.test.ts` | ✅ | ✅ S2 release |
| FR-20 Status derivation | F-07 | 1 | AC-07-01…09 | TEST-07-01…05, 07…09 | `unit/status.test.ts`, `api/grace-status.test.ts` | ✅ | ✅ S2 release · AC-07-06 ◐ (see §5) |
| FR-21 Project progress | F-08 | 1 | AC-08-01…04 | TEST-08-01…04 | `api/progress.test.ts` | ✅ | ✅ S2 release |
| FR-22 Progress board | F-16 | 3 | AC-16-01…09 | TEST-16-01…09, U1, U1b | `api/board.test.ts`, `unit/board.test.ts` | ✅ | ✅ S2 release · Prod PD-40…43 |
| FR-23 Summary / report | F-17 | 3 | AC-17-01…06 | TEST-17-01…06 | — (contract only) | ⏳ | ⏳ planned (target 6 Dec) |

## 2. Business rules

| Rule | Feature | Spr | AC | Planned tests | Actual test file(s) | Impl | Verified (version) |
|------|---------|:--:|----|---------------|---------------------|:--:|:--:|
| BR-01 Submission cutoff *(CR-01)* | F-05 | 1 | AC-05-03, 11, 12 | TEST-05-03, 12, 13, 13b | `api/submissions.test.ts`, `unit/rules.test.ts`, `api/grace-cutoff.test.ts` | ✅ | ✅ S2 release |
| BR-02 One current Submission | F-05, F-14 | 1/2 | AC-05-05, AC-14-04 | TEST-05-05, TEST-14-04 | `api/submissions.test.ts`, `api/revisions.test.ts` | ✅ | ✅ S2 release |
| BR-03 Future deadline | F-04 | 1 | AC-04-02 | TEST-04-02 | `api/milestones.test.ts`, `unit/rules.test.ts` | ✅ | ✅ S2 release |
| BR-04 Unique Milestone name | F-04 | 1 | AC-04-03 | TEST-04-03 | `api/milestones.test.ts` | ✅ | ✅ S2 release |
| BR-05 Missed: no Submission / Feedback | F-06 (+F-05) | 1 | AC-06-03, AC-07-08 | TEST-06-03, 07-08 | `api/feedback.test.ts`, `api/grace-status.test.ts` | ✅ | ✅ S2 release |
| BR-06 Feedback single & immutable | F-06 | 1 | AC-06-04 | TEST-06-04 | `api/feedback.test.ts` | ✅ | ✅ S2 release |
| BR-07 Submission / revision not deletable | F-05, F-14 | 1/2 | AC-05-08, AC-14-07 | TEST-05-08, 14-07 | `api/submissions.test.ts`, `api/revisions.test.ts` | ✅ | ✅ S2 release |
| BR-08 Milestone immutable in S1 / editable until first Submission (S3) | F-04 / F-15 | 1 / 3 | AC-04-06 / AC-15-03 | TEST-04-06 / TEST-15-03 | `api/milestones.test.ts` / — | ✅ S1 part · ⏳ S3 part | ✅ S1 part · ⏳ S3 part |
| BR-09 Invitation single-use, 48 h, replaced | F-09, F-10 | 2 | AC-09-01, 06, 06b, 08, AC-10-03…05, 07 | TEST-09-01, 06, 06b, 08, TEST-10-03…05, 07 | `api/invitations.test.ts`, `api/activation.test.ts`, `unit/invitations.test.ts` | ✅ | ✅ S2 release · Prod PD-35 |
| BR-10 University domain | F-09 | 2 | AC-09-02 | TEST-09-02 (API + unit) | `api/invitations.test.ts`, `unit/invitations.test.ts` | ✅ | ✅ S2 release · Prod PD-32 |
| BR-11 No duplicate / already in a team | F-09, F-10 | 2 | AC-09-03, 04, AC-10-03, 08 | TEST-09-03, 04, TEST-10-03, 08 | `api/invitations.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release |
| BR-12 Membership locked after first Submission | F-13, F-09, F-10 | 2 | AC-13-03, AC-09-05, AC-10-09 | TEST-13-03, 09-05, 10-09 | `api/memberships.test.ts`, `api/invitations.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release · Prod PD-26, 52 · race debt TD-03 |
| BR-13 Unique Team name | F-11, F-12 | 2 | AC-11-02, AC-12-02 | TEST-11-02, 12-02 | `api/teams.test.ts`, `api/projects-create.test.ts` | ✅ | ✅ S2 release · Prod PD-31 |
| BR-14 Unique email, one role | F-01, F-10 | 1/2 | AC-01-09, AC-10-03 | TEST-01-08, 10-03 | `api/auth.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release |
| BR-15 Hashed password; INVITED cannot log in | F-01, F-10 | 1/2 | AC-01-07, AC-10-01, 08 | TEST-01-07, 01-09, 10-01, 10-08 | `api/auth.test.ts`, `unit/auth.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release |
| BR-16 Status derivation *(CR-01)* | F-07, F-16 | 1/3 | AC-07-01…05, 08, 09, AC-16-09 | TEST-07-01…05, 08, 09, 16-09 | `unit/status.test.ts`, `api/grace-status.test.ts`, `api/board.test.ts` | ✅ | ✅ S2 release · Prod PD-41 |
| BR-17 Ownership / role access | F-02 + every route | 1/2/3 | AC-02-01…06, AC-09-09, 11-04/05, 12-05/07, 13-04/05, 14-06, 16-07/08 | TEST-02-01, 02-06, 08-04, 04-04, 05-07, 06-05/06, 09-09, 11-04/05, 12-05/07, 13-04/05, 14-06, 16-07/08 | `api/auth.test.ts`, `api/submissions.test.ts`, `api/progress.test.ts`, `api/milestones.test.ts`, `api/feedback.test.ts` + S2/S3 files | ✅ | ✅ S2 release · Prod PD-20…25 (TEST-02-02…05 have no own test — §5) |
| BR-18 Feedback bound to the current Submission / revision | F-06, F-14 | 1/2 | AC-06-08, AC-14-05, 05b | TEST-06-08, 14-05, 14-05b | `api/feedback.test.ts`, `api/revisions.test.ts` | ✅ | ✅ S2 release · Prod PD-15 |
| BR-19 ICT deadlines | F-04, F-07 | 1 | AC-07-07 | TEST-07-07 | `unit/status.test.ts` | ✅ | ✅ S2 release |
| BR-20 Frozen after Feedback | F-05, F-06 | 1 | AC-05-10, 13, AC-14-03 | TEST-05-11, 14, 14-03 | `api/submissions.test.ts`, `api/grace-cutoff.test.ts`, `api/revisions.test.ts` | ✅ | ✅ S2 release · Prod PD-16 |
| BR-21 Grace period 0–72 h *(CR-01)* | F-04 | 1 | AC-04-07…09 | TEST-04-07…09, 09b | `api/grace-create.test.ts` | ✅ | ✅ S2 release |
| BR-22 Late flag *(CR-01)* | F-05, F-14, F-16 | 1/2/3 | AC-05-11, 12, AC-14-08, AC-16-09 | TEST-05-12, 14-08, 16-09 | `api/grace-late.test.ts`, `api/revisions.test.ts`, `api/board.test.ts` | ✅ | ✅ S2 release |

## 3. Non-functional requirements

| NFR | Feature / responsibility | Spr | Measure / verification | Actual evidence | Verified |
|-----|--------------------------|:--:|------------------------|-----------------|:--:|
| NFR-01 Unauthenticated rejected | F-02, F-R | 1/3 | 401, no domain data, per route group | TEST-02-01, 01-05, 09-09, 11-05, 12-07, 13-05, 16-08 · Prod PD-24 | ✅ S2 release (full route table = AC-R-01 ⏳) |
| NFR-02 Server-side authorization | F-02, F-R | 1/3 | every protected op has a forbidden test | see BR-17 row | ✅ for all implemented write routes (AC-R-02 table ⏳) |
| NFR-03 Password / token hashing | F-01, F-10, F-09 | 1/2 | bcrypt ≥ 10; invitation token stored as SHA-256 only | TEST-01-09, 10-01 (bcrypt.compare), 09-01 (hash on row) | ✅ S2 release |
| NFR-04 Persistence across restart / redeploy | system, F-05 | 1 | saved data retrievable after reconnect and redeploy | TEST-05-10 · Lab 5 restart/redeploy · Prod PD-01…03 (data saved before the S2 deploy read back after it) | ✅ |
| NFR-05 p95 < 300 ms (reads, demo data) | F-R | 2→3 | measured script | — | ⏳ **not measured yet** (AC-R-05, target 10 Dec) |
| NFR-06 Local setup / container | system | 1 / Lab 5 | README, Dockerfile, CI image build | CI `test-and-docker` (image build) on every PR · Lab 5 | ✅ |
| NFR-07 AC → executed test | all features | 1/2/3 | every implemented AC maps to a passing test | this matrix, §5 lists the exceptions | ✅ with exceptions in §5 |
| NFR-08 Input validation | F-04, F-05, F-09…F-12, F-16 | 1/2/3 | invalid input → 422, nothing persisted | TEST-04-02, 05-04, 34-01…04, 40-01/02, 41-01/02, 09-10, 10-06, 11-03, 12-06, 16-06 · Prod PD-14 | ✅ S2 release |
| NFR-09 ICT time consistency | F-07 | 1 | injectable clock | TEST-07-07; FixedClock in all time-based API tests | ✅ S2 release |
| NFR-10 Submission authorship audit | F-05, F-14 | 1/2 | first/last audit + per-revision author | TEST-05-01, 05-02, 14-01, 14-02 | ✅ S2 release |

## 4. UI / E2E journeys

| Test | Journey | Covers | File | Verified |
|------|---------|--------|------|:--:|
| TEST-E2E-01 | Student logs in → submits → reloads and sees the persisted Submission | AC-05-01, 05-09, 08-01 | `e2e/sprint1.spec.ts` | ✅ S2 release |
| TEST-E2E-02 | Supervisor records Feedback → Completed (+ read-only Submission, artifact link) | AC-06-01, 07-04 | `e2e/sprint1.spec.ts` | ✅ S2 release |
| TEST-E2E-03 | Supervisor invites → invitee activates via link → logs in → sees Project; link reuse rejected | AC-09-01, 10-01, 10-02, BR-09 | `e2e/sprint2.spec.ts` | ✅ S2 release |
| TEST-42-01/02, 45-01/02 | No sideways scroll; short UI words whole at 375/1280 px | #42, #45 (Lab 6) | `e2e/layout.spec.ts` | ✅ S2 release |
| TEST-61-01/02 | After the cutoff, both pages name the submission cutoff | #61 | `e2e/cutoff-copy.spec.ts` | ✅ #77 |

## 5. Coverage gaps, weak coverage and planned final verification

| Item | Status at D2 | Planned final verification |
|------|--------------|----------------------------|
| **FR-13, FR-14, BR-08 (S3 part) — F-15** | Contract + AC/STS only; not implemented | Implement with TEST-15-01…09 (RED→GREEN), target 6 Dec |
| **FR-23 — F-17** | Contract + AC/STS only; not implemented | TEST-17-01…06, target 6 Dec |
| **NFR-05 performance** | Not measured | `scripts/perf.ts`, p95 table, AC-R-05, target 10 Dec |
| **AC-07-06** (status is derived, no setter) | No automated test; evidence is code inspection (no write field/endpoint) and TEST-04-06 (no mutation route) | Add an API test asserting `status` in a request body is ignored, F-R, target 10 Dec |
| **AC-02-02…05** | No tests with ids TEST-02-02…05; the behaviour is covered by TEST-08-04 (AC-02-02, 02-04), TEST-04-04 & 06-05 (AC-02-03), TEST-05-07 (AC-02-05) | **Covered in Sprint 3 (#82):** `tests/api/route-authz.test.ts` TEST-R-02 tags each cell with AC-02-02/03/04/05 across every protected route (regression test; mutation-checked). Final result recorded at the final tag. |
| **Vacuous RED** | TEST-12-05, 13-04, 16-07 already passed at their RED commit (missing route = 404). They are valid negative tests but not TDD evidence | — (disclosed) |
| **TD-03 Membership race** | BR-12 count-then-delete under READ COMMITTED can race a first Submission (PR #72 review) | **Resolved in Sprint 3 (#84):** shared Team-row lock; TEST-13-07 RED `7e17ee8` (200/204 reproduced) → GREEN `2e645d7`. Final result recorded at the final tag. |
| **AC-R-01…07** | Planned | F-R contract, target 10 Dec |

**Uncovered baseline requirements:** none — every FR/BR/NFR has a feature or responsibility, a sprint and AC or a
measure. Not yet *verified*: FR-13, FR-14, FR-23, BR-08 (S3 part), NFR-05.

## 6. Approved baseline changes reflected here

- **D-03** Feedback recordable before the deadline ([ADR-0003](adr/0003-feedback-recordable-once-submission-exists.md)).
- **D-08** Milestone edit/delete moved from Sprint 2 to Sprint 3 (FR-13/14, BR-08, F-15).
- **D-09** Submission frozen once Feedback exists (BR-20).
- **D-10 / CR-01** per-Milestone grace period (#49, Lab 7): BR-01/05/16 revised, BR-21/22 added.
- **D-11** an ACTIVE account cannot be re-invited in Sprint 2 (F-09/F-13 limitation).
- **D-12** Feedback linked to the current revision; Invitation `EXPIRED` derived (F-14, F-09).
- Contract amendments from teammate review: F-16 v0.2 (`gracePeriodHours` per row, PR #68), F-10 v0.2 (AC-10-09, PR #68),
  F-14 v0.2 (AC-14-05b, PR #69), F-09 v0.2/v0.3 (page, check order, AC-09-06b, PR #70).

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-07 | team | Initial traceability matrix. |
| 0.2 | 2026-11-07 | team | Added BR-20 row and E2E journeys; fixed BR-14→AC-01-09; recorded approved changes D-08, D-09. |
| 0.3 | 2026-11-28 | team | **CR-01 (#49):** BR-01/05/16 rows revised, BR-21/22 added, FR-11/FR-15 and BR-20 rows extended, D-10 recorded. |
| 0.4 | 2026-11-29 | team (#76) | **Deliverable 2:** one matrix with actual test files, implementation and result per row (S2 release `v2.0.0-sprint2`, CI, production checks); Sprint 2 and F-16 rows filled; NFR evidence; explicit gaps (§5) incl. AC-07-06 and AC-02-02…05, which v0.1–0.3 showed as ✅ without a dedicated test. |
