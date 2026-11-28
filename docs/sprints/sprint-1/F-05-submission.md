# F-05 — Submission Create / Overwrite
**Sprint 1** · Realizes FR-15, FR-16, BR-01, BR-02, BR-07, NFR-08, NFR-10 · Depends on: F-04

## 1. Feature SDS

### Behavior & workflow
A Student of the owning Team creates the Team's Submission for a Milestone, or overwrites it before the
deadline. The endpoint is an **idempotent upsert**: the first call creates the single current record
(recording `firstSubmittedBy/At`); later calls before the cutoff update it (recording `lastUpdatedBy/At`).
There is exactly **one current Submission per (Milestone, Team)** and it **cannot be deleted**. Any team
member can overwrite; last write wins (no conflict detection). The current Submission is retrievable by team
members and read-only to the assigned Supervisor.

### Business rules / validation
- **BR-01 (revised, CR-01)** reject create/overwrite when `now ≥ milestone.submissionCutoff` (= `deadline + gracePeriodHours`, ICT/UTC instants) → 422 `CUTOFF_PASSED`. *(v0.1–0.2: `now ≥ milestone.deadline`; identical when the grace period is 0.)* Between the deadline and the cutoff a save is **accepted**.
- **BR-22 (CR-01) Late flag** every response that serializes a Submission includes `late` = `submission.lastUpdatedAt ≥ milestone.deadline`, computed by the server on every read (not stored). Those are four: PUT `/api/milestones/:id/submission`, GET `/api/milestones/:id/submission`, GET `/api/milestones/:id`, and the `submission` embedded in GET `/api/projects/:id/progress` (F-08). A Submission last saved before the deadline is `late: false`; overwriting it at/after the deadline (inside the grace window) makes it `late: true`.
- **BR-02** one current Submission per `(milestoneId, teamId)` — DB unique constraint + upsert. Two concurrent first-submits **both return 200 and leave exactly one row**. Implement with `INSERT … ON CONFLICT (milestone_id, team_id) DO UPDATE`, or catch Prisma error `P2002` and retry as an update. (Verify that Prisma's `upsert` actually compiles to a native upsert for this query before relying on it; otherwise use raw `ON CONFLICT`.)
- **BR-20** once **Feedback exists** for the Milestone/Team, the Submission is **frozen**: any overwrite is rejected with 409 `FEEDBACK_RECORDED`. The current Submission becomes immutable and the Milestone is Completed (final). (See D-09.)
- **BR-07** no delete endpoint.
- **NFR-08** `title` non-empty (≤ 200), `description` ≤ 2000, `link` a valid `http(s)` URL → else 422.
- **NFR-10** persist `firstSubmittedBy/At` (set once) and `lastUpdatedBy/At` (each write).
- **BR-05** if the Milestone is already Missed (past deadline, no submission) the first submit is rejected by BR-01 anyway (cutoff), i.e. a Missed Milestone cannot be submitted to.

### Permissions (via F-02)
- Create/overwrite: STUDENT who is a member of the owning Team. Supervisor → 403; other-team student → 404; anonymous → 401.
- View: team member or assigned Supervisor; others → 404.

## 2. UI / API / data spec

### API
| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| PUT | `/api/milestones/:id/submission` | `{ title, description, link }` | `200 { submission }` (current record, incl. derived `late`) | 401; 403 (supervisor); 404 (not member / unknown); 422 VALIDATION (bad field) or `CUTOFF_PASSED` (BR-01); 409 `FEEDBACK_RECORDED` (BR-20, overwrite after Feedback) |
| GET | `/api/milestones/:id/submission` | — | `200 { submission }` or `200 { submission: null }` if none | 401; 404 (not own/assigned) |

`PUT` (not POST) signals idempotent upsert of the single current record.

### UI
- Student Milestone detail: form (title, description, link) prefilled with the current Submission if any; submit; shows "last updated by X at …(ICT)"; **(CR-01) stays enabled after the deadline until the submission cutoff, with a banner "Deadline passed — late submissions are accepted until <cutoff> (ICT) and will be marked Late"**; disabled with an explanatory message once the **cutoff** has passed; inline validation and cutoff error.
- Supervisor Milestone detail: the same Submission shown **read-only**, with a **Late** badge when `late` is true and the cutoff shown when the grace period is > 0. The Student view shows the same Late badge.

### Data
`Submission` (M1): unique `(milestoneId, teamId)`; audit fields. No further migration in Sprint 1.
*(Sprint 2 M2 adds `SubmissionRevision`; the Sprint-1 single record becomes revision #1 — additive.)*

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-05-01** | team member submits valid data before the deadline, first time | 200; persisted; `firstSubmittedBy/At` set (NFR-10) |
| **AC-05-02** | a member overwrites before the deadline | 200; same single record updated; `lastUpdatedBy/At` changes; `firstSubmittedBy/At` unchanged |
| **AC-05-03** *(revised, CR-01)* | submit/overwrite at or after the **submission cutoff** (BR-01) | 422 `CUTOFF_PASSED`; no change persisted (with a grace period of 0 this is the original deadline rule) |
| **AC-05-04** | title empty, or link not `http(s)` (NFR-08) | 422; nothing persisted |
| **AC-05-05** | two concurrent first-submits for one (milestone, team) (BR-02) | both succeed (200); exactly one current row exists |
| **AC-05-06** | a student of another team submits | 404 |
| **AC-05-07** | a supervisor submits | 403 |
| **AC-05-08** | any delete attempt on a Submission (BR-07) | no route (404/405); record remains |
| **AC-05-09** | GET the Milestone's submission after saving | 200 returns the persisted current Submission |
| **AC-05-10** | a member overwrites the Submission **after Feedback has been recorded** (BR-20) | 409 `FEEDBACK_RECORDED`; the Submission is unchanged |
| **AC-05-11** *(CR-01)* | first submit with `deadline ≤ now < submissionCutoff` (grace window) | 200; persisted; `late: true`; `firstSubmittedBy/At` set |
| **AC-05-12** *(CR-01)* | a Submission saved at `deadline − 1 ms` is `late: false`; the same Submission is overwritten at `deadline` (exactly) | 200 both times; `late` changes false → true; `firstSubmittedBy/At` unchanged |
| **AC-05-13** *(CR-01)* | Feedback is recorded inside the grace window, then a member overwrites (still before the cutoff) | 409 `FEEDBACK_RECORDED`; unchanged (BR-20 preserved) |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-05-01 | AC-05-01 | API/DB | member session; future-deadline milestone | PUT valid | 200; row created; first-audit set |
| TEST-05-02 | AC-05-02 | API/DB | existing submission | PUT again (diff member) | 200; one row; last-audit updated, first-audit stable |
| TEST-05-03 | AC-05-03 | API+Unit | injectable clock past deadline, **grace 0** (unchanged test, retained as the regression guard) | PUT | 422 CUTOFF_PASSED; unit test on cutoff rule |
| TEST-05-04 | AC-05-04 | API | member session | PUT empty title / bad link | 422; no persistence |
| TEST-05-05 | AC-05-05 | API/DB | future-deadline milestone, no submission | fire two concurrent PUTs | both 200; exactly one row (unique constraint) |
| TEST-05-06 | AC-05-06 | API | other-team student | PUT | 404 |
| TEST-05-07 | AC-05-07 | API | supervisor | PUT | 403 |
| TEST-05-08 | AC-05-08 | API | existing submission | DELETE | route absent (404/405) |
| TEST-05-09 | AC-05-09 | API/DB | after TEST-05-01 | GET submission | 200 = saved data |
| TEST-05-10 | NFR-04 | API/DB | saved submission; restart app/reconnect | GET submission | 200 = unchanged (persistence) |
| TEST-05-11 | AC-05-10 | API/DB | submission + feedback exist | PUT overwrite | 409 `FEEDBACK_RECORDED`; row unchanged |
| TEST-05-12 *(CR-01)* | AC-05-11, AC-05-12 | API/DB | milestone created via POST with `gracePeriodHours: 24`; clock set to `D − 1 ms`, then `D` | PUT at `D − 1 ms` → PUT again at `D` (and a first submit on a second milestone at `D`); then read the Submission through GET submission, GET milestone and GET progress | `late: false` then `late: true` on PUT and on all three reads; 200; first-audit unchanged; first submit inside grace → 200 `late: true` |
| TEST-05-13 *(CR-01)* | AC-05-03 (revised) | API/DB | grace 24 h, `C = D + 24 h` | PUT at `C − 1 ms` (first submit) → 200 `late: true`; PUT at `C` | 200 at `C − 1 ms`; **422 `CUTOFF_PASSED` at `C`**, row unchanged |
| TEST-05-14 *(CR-01)* | AC-05-13 | API/DB | grace 24 h; submission saved inside grace; supervisor records Feedback inside grace | PUT overwrite (still before `C`) | 409 `FEEDBACK_RECORDED`; row unchanged |
| TEST-05-15 *(CR-01)* | AC-05-06, AC-05-07 (during grace) | API | clock inside the grace window | other-team student PUT; supervisor PUT | 404; 403 (access unchanged inside the grace window) |

## 5. Definition of Done
Product DoD + : cutoff is a unit test with a fixed clock (BR-01); uniqueness proven with a concurrent-submit
test against the DB constraint, both calls 200 and one row (BR-02); the post-Feedback freeze proven (409,
BR-20); audit fields asserted (NFR-10); persistence reload test green (NFR-04); no delete path; forbidden
role/ownership covered. TDD red→green for BR-01, BR-02 and BR-20.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-07 | team | Initial contract. |
| 0.2 | 2026-11-07 | team | Added BR-20 freeze-after-Feedback (AC-05-10/TEST-05-11); made the concurrency outcome deterministic (both 200, one row) and specified native upsert; removed `DUPLICATE_SUBMISSION`. |
| 0.3 | 2026-11-28 | team | **CR-01 (#49), amended after teammate review of PR #50:** `late` is returned by all four endpoints that serialize a Submission (incl. the one embedded in `/progress`). **CR-01 (#49):** BR-01 now uses the submission cutoff (deadline + grace); BR-22 Late flag; AC-05-03 revised (grace 0 = old rule, TEST-05-03 unchanged); AC-05-11..13 / TEST-05-12..15; UI banner and Late badge. |
