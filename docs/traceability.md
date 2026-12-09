# Requirements → Feature → Sprint → Verification → Result Traceability
**Product:** CPMS · Final delivery: release **`v3.0.0`** (built from this tree; application code identical to the UAT-accepted `v3.0.0-rc1`)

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
- **RC** = tag `v3.0.0-rc1` = `152ffb5` (release PR #96; same tree as `sprint-03` @ `0714a76`). Local run before
  the release: Vitest **176/176** in 3 runs (33 files), Playwright **12/12**, `tsc` clean
  (log `final-evidence/rc1-regression-0714a76.txt`); CI `test-and-docker` on PR #96 and in Deploy demo run
  [48320660236](https://github.com/FramePongrit/Course-Project-Management-System/actions/runs/48320660236): passed.
- **PC-xx** = post-deploy production checks on Cloud Run revision `s87d9c6b4-00014-xbv` (2026-12-09 22:25 ICT): **9/9**
  (`final-evidence/prod-checks/rc1-prod-check.mjs`).
- **UAT-xx** = independent UAT re-test by Team YaWan (tester Nara Kosiyaporn) on the same revision, 2026-12-09
  23:10–23:15 ICT: **10/10 PASS, Accepted** ([PR #97 comment](https://github.com/FramePongrit/Course-Project-Management-System/pull/97#issuecomment-7558006125); handoff `docs/final/uat-handoff.md`).
- **S3+** = work merged into `sprint-03` after the RC without application-code changes (`scripts/`, `tests/`, `docs/`):
  PR #98 (`5110ac7`, NFR-05) and PR #99 (`46a35a2`, AC-R-04). CI `test-and-docker` passed on both.
- **Final** = the tree released as tag **`v3.0.0`**. It is `sprint-03` @ `fb9e300` + this docs PR (#100), and the
  regression ran on `87-final-docs` @ `a975f9d`. `git diff v3.0.0-rc1 -- src client prisma Dockerfile package-lock.json .github deploy`
  is **empty**: the application is the one the partner accepted.
  - Vitest **178/178** in 3 runs (34 files, 0 skipped); Playwright **13/13** (incl. `ui-states.spec.ts`); `tsc` clean; build ok.
  - `npm run perf`: p95 17.1–17.9 ms.
  - Log: `final-evidence/final-regression-a975f9d.txt`.
  - Every row marked "RC" is re-confirmed by this run. The post-deploy production check and the restart/redeploy
    durability check (AC-R-07) can only run after the release deploy; they are recorded in Issue #88 and in the
    final report.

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
| FR-09 Remove Membership | F-13 | 2 (+TD-03 in 3) | AC-13-01…07 | TEST-13-01…07 | `api/memberships.test.ts` | ✅ | ✅ S2 release · Prod PD-51/52 · TEST-13-07 (TD-03) ✅ RC · UAT-09 |
| FR-10 View own / assigned | F-08, F-11 (+F-02) | 1/2 | AC-08-01, 02, 04 · AC-11-06 | TEST-08-01, 02, 04, TEST-FR-10 · TEST-11-06 | `api/progress.test.ts`, `api/teams.test.ts` | ✅ | ✅ S2 release |
| FR-11 Create Milestone *(+grace, CR-01)* | F-04 | 1 | AC-04-01, 04, 05, 07…09 | TEST-04-01, 04, 05, 07…09 | `api/milestones.test.ts`, `api/grace-create.test.ts` | ✅ | ✅ S2 release · Prod PD-10 |
| FR-12 View Milestones | F-04, F-08 | 1 | AC-08-01 | TEST-08-01 | `api/progress.test.ts` | ✅ | ✅ S2 release |
| FR-13 Edit Milestone | F-15 | 3 | AC-15-01, 03…07 | TEST-15-01, 03…07, E2E-04 | `api/milestone-edit.test.ts`, `api/milestone-lock.test.ts`, `e2e/sprint3.spec.ts` | ✅ | ✅ RC · PC-04 · UAT-09 |
| FR-14 Delete Milestone | F-15 | 3 | AC-15-02, 03, 07, 08 | TEST-15-02, 03, 07, 08, E2E-04 | `api/milestone-edit.test.ts`, `api/milestone-lock.test.ts`, `e2e/sprint3.spec.ts` | ✅ | ✅ RC · PC-05 · UAT-09 |
| FR-15 Submit / overwrite *(until cutoff, CR-01)* | F-05 | 1 | AC-05-01, 02, 09, 11 | TEST-05-01, 02, 09, 12 | `api/submissions.test.ts`, `api/grace-late.test.ts`, `e2e/sprint1.spec.ts` (E2E-01) | ✅ | ✅ S2 release · Prod PD-11/12 |
| FR-16 View Submission | F-05 | 1 | AC-05-09 | TEST-05-09 | `api/submissions.test.ts` | ✅ | ✅ S2 release |
| FR-17 Revision history | F-14 | 2 | AC-14-01…09 | TEST-14-01…09, 05b, U1 | `api/revisions.test.ts`, `unit/revisions.test.ts` | ✅ | ✅ S2 release (TEST-14-09: migration check local + Prod PD-01…03) |
| FR-18 Record Feedback | F-06 | 1 | AC-06-01, 02 | TEST-06-01, 02 | `api/feedback.test.ts`, `e2e/sprint1.spec.ts` (E2E-02) | ✅ | ✅ S2 release · Prod PD-15 |
| FR-19 View Feedback | F-06 | 1 | AC-06-07 | TEST-06-07 | `api/feedback.test.ts` | ✅ | ✅ S2 release |
| FR-20 Status derivation | F-07 | 1 | AC-07-01…09 | TEST-07-01…09 | `unit/status.test.ts`, `api/grace-status.test.ts`, `api/failure-handling.test.ts` (TEST-07-06) | ✅ | ✅ S2 release · AC-07-06 ✅ RC (TEST-07-06, PR #94) |
| FR-21 Project progress | F-08 | 1 | AC-08-01…04 | TEST-08-01…04 | `api/progress.test.ts` | ✅ | ✅ S2 release |
| FR-22 Progress board | F-16 | 3 | AC-16-01…09 | TEST-16-01…09, U1, U1b | `api/board.test.ts`, `unit/board.test.ts` | ✅ | ✅ S2 release · Prod PD-40…43 |
| FR-23 Summary / report | F-17 | 3 | AC-17-01…06 | TEST-17-01…06, U1, U2 | `api/board-summary.test.ts`, `unit/board-summary.test.ts` | ✅ | ✅ RC · PC-06 · UAT-10 |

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
| BR-08 Milestone immutable in S1 / editable until first Submission (S3) | F-04 / F-15 | 1 / 3 | AC-04-06 / AC-15-03, 08 | TEST-04-06 / TEST-15-03, 15-08 | `api/milestones.test.ts` / `api/milestone-lock.test.ts` | ✅ | ✅ S1 part · ✅ S3 part RC · PC-04 · UAT-09 |
| BR-09 Invitation single-use, 48 h, replaced | F-09, F-10 | 2 | AC-09-01, 06, 06b, 08, AC-10-03…05, 07 | TEST-09-01, 06, 06b, 08, TEST-10-03…05, 07 | `api/invitations.test.ts`, `api/activation.test.ts`, `unit/invitations.test.ts` | ✅ | ✅ S2 release · Prod PD-35 |
| BR-10 University domain | F-09 | 2 | AC-09-02 | TEST-09-02 (API + unit) | `api/invitations.test.ts`, `unit/invitations.test.ts` | ✅ | ✅ S2 release · Prod PD-32 |
| BR-11 No duplicate / already in a team | F-09, F-10 | 2 | AC-09-03, 04, AC-10-03, 08 | TEST-09-03, 04, TEST-10-03, 08 | `api/invitations.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release |
| BR-12 Membership locked after first Submission | F-13, F-09, F-10 | 2 (+3) | AC-13-03, 13-07, AC-09-05, AC-10-09 | TEST-13-03, 13-07, 09-05, 10-09 | `api/memberships.test.ts`, `api/invitations.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release · Prod PD-26, 52 · race TD-03 fixed ✅ RC (TEST-13-07) · UAT-09 |
| BR-13 Unique Team name | F-11, F-12 | 2 | AC-11-02, AC-12-02 | TEST-11-02, 12-02 | `api/teams.test.ts`, `api/projects-create.test.ts` | ✅ | ✅ S2 release · Prod PD-31 |
| BR-14 Unique email, one role | F-01, F-10 | 1/2 | AC-01-09, AC-10-03 | TEST-01-08, 10-03 | `api/auth.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release |
| BR-15 Hashed password; INVITED cannot log in | F-01, F-10 | 1/2 | AC-01-07, AC-10-01, 08 | TEST-01-07, 01-09, 10-01, 10-08 | `api/auth.test.ts`, `unit/auth.test.ts`, `api/activation.test.ts` | ✅ | ✅ S2 release |
| BR-16 Status derivation *(CR-01)* | F-07, F-16 | 1/3 | AC-07-01…05, 08, 09, AC-16-09 | TEST-07-01…05, 08, 09, 16-09 | `unit/status.test.ts`, `api/grace-status.test.ts`, `api/board.test.ts` | ✅ | ✅ S2 release · Prod PD-41 |
| BR-17 Ownership / role access | F-02 + every route | 1/2/3 | AC-02-01…06, AC-R-01/02, feature AC (09-09, 11-04/05, 12-05/07, 13-04/05, 14-06, 15-07, 16-07/08, 17-04/06) | TEST-R-INV, R-01, R-02, R-02b, R-02c + feature tests | `api/route-authz.test.ts` (every API route × 5 personas) + feature test files | ✅ | ✅ RC · PC-07 · UAT-03, 08, 10 |
| BR-18 Feedback bound to the current Submission / revision | F-06, F-14 | 1/2 | AC-06-08, AC-14-05, 05b | TEST-06-08, 14-05, 14-05b | `api/feedback.test.ts`, `api/revisions.test.ts` | ✅ | ✅ S2 release · Prod PD-15 |
| BR-19 ICT deadlines | F-04, F-07 | 1 | AC-07-07 | TEST-07-07 | `unit/status.test.ts` | ✅ | ✅ S2 release |
| BR-20 Frozen after Feedback | F-05, F-06 | 1 | AC-05-10, 13, AC-14-03 | TEST-05-11, 14, 14-03 | `api/submissions.test.ts`, `api/grace-cutoff.test.ts`, `api/revisions.test.ts` | ✅ | ✅ S2 release · Prod PD-16 |
| BR-21 Grace period 0–72 h *(CR-01)* | F-04 | 1 | AC-04-07…09 | TEST-04-07…09, 09b | `api/grace-create.test.ts` | ✅ | ✅ S2 release |
| BR-22 Late flag *(CR-01)* | F-05, F-14, F-16 | 1/2/3 | AC-05-11, 12, AC-14-08, AC-16-09 | TEST-05-12, 14-08, 16-09 | `api/grace-late.test.ts`, `api/revisions.test.ts`, `api/board.test.ts` | ✅ | ✅ S2 release |

## 3. Non-functional requirements

| NFR | Feature / responsibility | Spr | Measure / verification | Actual evidence | Verified |
|-----|--------------------------|:--:|------------------------|-----------------|:--:|
| NFR-01 Unauthenticated rejected | F-02, F-R | 1/3 | 401, no domain data, **every** protected route | TEST-R-01 (all 23 protected routes; TEST-R-INV keeps the table complete) · PC-07 | ✅ RC |
| NFR-02 Server-side authorization | F-02, F-R | 1/3 | every protected op has a forbidden test | TEST-R-02 (403 wrong role / 404 wrong owner per persona), R-02b, R-02c; mutation check in `final-evidence/FR1-route-authz.txt` | ✅ RC |
| NFR-03 Password / token hashing | F-01, F-10, F-09 | 1/2 | bcrypt ≥ 10; invitation token stored as SHA-256 only | TEST-01-09, 10-01 (bcrypt.compare), 09-01 (hash on row) · code check + `npm audit` in `docs/final/security-hygiene.md` | ✅ S2 release · ✅ RC (dependency advisories disclosed as TD-05) |
| NFR-04 Persistence across restart / redeploy | system, F-05 | 1/3 | saved data retrievable after reconnect and redeploy (AC-R-07) | TEST-05-10 · Lab 5 restart/redeploy · Prod PD-01…03 · PC-03 (D2 data read back after a DB pause/restart and the RC redeploy) | ✅ RC · ✅ Final suite (TEST-05-10) · AC-R-07 GCP restart/redeploy check after the `v3.0.0` deploy (Issue #88, report) |
| NFR-05 p95 < 300 ms (reads, demo data) | F-R | 2→3 | AC-R-05: p95 < 300 ms, 100 requests per read endpoint, local, seeded | TEST-R-05 `npm run perf` (`scripts/perf.ts`) | ✅ S3+ (`5110ac7`, 3 runs): p95 30–37 ms for progress, board, board/summary, revisions · ✅ Final (`a975f9d`): p95 17.1–17.9 ms |
| NFR-06 Local setup / container | system | 1 / Lab 5 | README, Dockerfile, CI image build | CI `test-and-docker` (image build) on every PR · Lab 5 | ✅ |
| NFR-07 AC → executed test | all features | 1/2/3 | every implemented AC maps to a passing test | this matrix; §5 lists the exceptions | ✅ RC with exceptions in §5 |
| NFR-08 Input validation | F-04, F-05, F-09…F-12, F-15, F-16, F-R | 1/2/3 | invalid input → 422, nothing persisted; malformed JSON / unknown route → JSON error | TEST-04-02, 05-04, 34-01…04, 40-01/02, 41-01/02, 09-10, 10-06, 11-03, 12-06, 15-04, 16-06, R-03a…c · Prod PD-14 · PC-08 | ✅ RC |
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
| **FR-13, FR-14, BR-08 (S3 part) — F-15** | Contract only | ✅ **Closed (#80, PR #90):** TEST-15-01…09 RED→GREEN, E2E-04; RC · PC-04/05 · UAT-09 |
| **FR-23 — F-17** | Contract only | ✅ **Closed (#81, PR #92):** TEST-17-01…06 RED→GREEN; RC · PC-06 · UAT-10 |
| **NFR-05 performance** | Not measured | ✅ **Closed (#85, PR #98):** p95 30–37 ms at `5110ac7`; 17.1–17.9 ms on the final tree; target < 300 ms |
| **AC-07-06** (status is derived, no setter) | No automated test | ✅ **Closed (#83, PR #94):** TEST-07-06 (forged `status` ignored on POST/PATCH/PUT; no setter route). Regression test, not TDD: the behaviour already existed |
| **AC-02-02…05** | No tests with ids TEST-02-02…05 | ✅ **Closed (#82, PR #95):** `api/route-authz.test.ts` TEST-R-02 tags each cell with AC-02-02/03/04/05 across every protected route. Regression test (existing code passed); mutation-checked |
| **Vacuous RED** | TEST-12-05, 13-04, 16-07 passed at their RED commit (missing route = 404) | Disclosed. In Sprint 3 the regression-only tests (#94, #95, #98, #99) are labelled as such and are not counted as TDD evidence |
| **TD-03 Membership race** | count-then-delete could race a first Submission | ✅ **Resolved (#84, PR #93):** shared Team-row lock; TEST-13-07 RED `7e17ee8` (200/204 reproduced) → GREEN `2e645d7` |
| **AC-R-01…05** | Planned | ✅ RC / S3+: R-01/02 (PR #95), R-03 (PR #94), R-04 (PR #99: 10 pages at 375 px + empty/error states in E2E, `docs/final/ui-states-checklist.md`), R-05 (PR #98) |
| **TD-04** repeated `?status=` on `GET /api/board` is ignored instead of 422 (PR #73 review) | Accepted debt, planned for F-R | **Still open.** A fix changes `src/` and would void the RC acceptance without a partner re-test (UAT-10). Impact: low (the extra values are ignored; ownership is unaffected). Decision recorded at the final tag |
| **AC-R-06** | Planned | ✅ **Closed:** final tree Vitest 178/178 ×3, Playwright 13/13, 0 skipped |
| **AC-R-07** | Planned | Runs after the `v3.0.0` deploy (GCP restart/redeploy, data saved before is read back unchanged); recorded in Issue #88 and the final report. Partial evidence already: PC-03 on the RC |
| **Dependency advisories (TD-05)** | — | `npm audit --omit=dev`: 6 high + 1 moderate in `zod`, `react-router(-dom)`, `prisma`/`@prisma/config` (transitive). Not exploitable through the current code paths; fixes need semver-major upgrades, deferred past the UAT-accepted release. See `docs/final/security-hygiene.md` |

**Uncovered baseline requirements:** none — every FR/BR/NFR has a feature or responsibility, a sprint and AC or a
measure. All baseline FR/BR are implemented and verified on the RC and re-confirmed on the final tree. Only AC-R-07
(GCP durability check after the release deploy) remains, recorded outside the tagged tree (Issue #88, report).

## 6. Approved baseline changes reflected here

- **D-03** Feedback recordable before the deadline ([ADR-0003](adr/0003-feedback-recordable-once-submission-exists.md)).
- **D-08** Milestone edit/delete moved from Sprint 2 to Sprint 3 (FR-13/14, BR-08, F-15).
- **D-09** Submission frozen once Feedback exists (BR-20).
- **D-10 / CR-01** per-Milestone grace period (#49, Lab 7): BR-01/05/16 revised, BR-21/22 added.
- **D-11** an ACTIVE account cannot be re-invited in Sprint 2 (F-09/F-13 limitation).
- **D-12** Feedback linked to the current revision; Invitation `EXPIRED` derived (F-14, F-09).
- Sprint 3 contract amendments: F-15 v0.2 (TEST-15-08 excludes 5xx; shared Team lock, PR #90), F-13 v0.2 (AC-13-07 for TD-03, PR #93), F-R v0.2 (TEST-R-INV/02b/02c, PR #95). No baseline requirement was added or removed in Sprint 3.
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
| 0.5 | 2026-12-10 | Frame (with AI assistance) (#87) | **Final (RC):** Sprint 3 rows filled with actual tests and results on `v3.0.0-rc1` (RC regression, production checks PC-01…09, independent UAT 10/10); NFR-01/02/05/08 measured; §5 gaps closed or carried to the final tag; TD-05 dependency advisories disclosed. Final-tree regression (`a975f9d`: 178/178 ×3, E2E 13/13, perf p95 ≤ 17.9 ms) recorded; AC-R-07 follows the deploy. |
