# F-14 — Submission Revisions (+ migration M2)
**Sprint 2** · Realizes FR-17, BR-18 (extended), BR-07, NFR-10, NFR-04 · Depends on: F-05, F-06 · Evolves F-05 ·
Issue [#63](https://github.com/FramePongrit/Course-Project-Management-System/issues/63) · Owner: Frame

## 1. Feature SDS

### Behavior & workflow
Every **accepted** create/overwrite of a Team's Submission (F-05, `PUT /api/milestones/:id/submission`) also
appends an **immutable, numbered `SubmissionRevision`** holding the saved title, description and link, the
author and the save time. Revision numbers start at 1 per Submission and increase by exactly 1. The newest
revision is the **current** one; `Submission.currentRevisionId` points to it. The Submission row keeps its
Sprint-1 meaning (the current content + audit fields), so every Sprint-1 endpoint is unchanged.

Team members and the assigned Supervisor read the revision history (newest first). Revisions can never be
edited or deleted (no endpoint), like Submissions (BR-07).

When Feedback is recorded (F-06) it is linked to the Submission **and to its current revision** (BR-18
extended), so the response says which revision was reviewed. Because Feedback freezes the Submission (BR-20),
the reviewed revision stays the current one.

```
Student PUT ──► validate (NFR-08) ─► cutoff (BR-01) ─► frozen? (BR-20) ─► ┌─ one DB transaction ───────────────┐
                                                                           │ insert Submission if absent (no-op │
                                                                           │   on conflict, BR-02)               │
                                                                           │ lock Submission row (FOR UPDATE)    │
                                                                           │ update content + lastUpdatedBy/At   │
                                                                           │ n = max(revisionNumber) + 1         │
                                                                           │ insert SubmissionRevision #n        │
                                                                           │ set currentRevisionId = #n          │
                                                                           └─────────────────────────────────────┘
```

### Business rules / validation
- **FR-17 / BR-18** one revision per accepted save; numbers 1..n without gaps or duplicates (DB unique
  `(submissionId, revisionNumber)`); the row lock serializes concurrent saves of the same Submission.
- A **rejected** save (422 `VALIDATION`, 422 `CUTOFF_PASSED`, 409 `FEEDBACK_RECORDED`, 401/403/404) creates **no** revision.
- **BR-02 preserved:** two concurrent first-submits both return 200, leave one Submission row and revisions #1 and #2.
- **BR-22 on revisions:** each revision carries `late = authoredAt ≥ milestone.deadline` (derived, not stored).
- **BR-07:** no update/delete route for revisions.
- **NFR-10:** `authoredById`/`authoredAt` per revision; Submission first/last audit fields unchanged in meaning.
- Revision content is the **trimmed** saved content (same as the Submission row).

### Permissions (via F-02)
Read history: Team member or assigned Supervisor → 200; other-team Student or other Supervisor → 404;
anonymous → 401. Revisions are created only through the existing Student-only PUT.

## 2. UI / API / data spec

### API
| Method | Path | Success | Errors |
|--------|------|---------|--------|
| GET | `/api/milestones/:id/revisions` | `200 { revisions: [ { id, revisionNumber, title, description, link, authoredById, authoredByName, authoredAt, late, current } ] }` newest first; `[]` when no Submission | 401; 404 (unknown / not own / not assigned) |
| PUT | `/api/milestones/:id/submission` *(changed)* | as F-05, plus `submission.currentRevisionNumber` | unchanged |
| GET | `/api/milestones/:id/submission`, `/api/milestones/:id` *(changed)* | Submission object adds `currentRevisionNumber` (null for a legacy row without revisions) | unchanged |
| POST/GET | `/api/milestones/:id/feedback` *(changed)* | Feedback object adds `revisionNumber` (null for legacy Feedback without a revision) | unchanged |

### UI
- Student Milestone detail and Supervisor Milestone detail: a **"Revision history"** card listing each
  revision: `#n` · title · link · author · saved at (ICT) · **Late** badge when `late` · "current" marker on the
  newest. Empty state: "No revisions yet." The Feedback card states "Feedback on revision #n".

### Data — migration M2 (see [index](README.md#migration-m2-additive--no-sprint-1-table-is-restructured))
`SubmissionRevision` table; `Submission.currentRevisionId` (nullable, unique); `Feedback.revisionId` (nullable);
backfill revision #1 for each existing Submission and link existing Feedback. Additive only.

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-14-01** | a member submits for the first time | 200; revision #1 exists with the saved content, author and time; it is current; `currentRevisionNumber = 1` |
| **AC-14-02** | a (different) member overwrites before the cutoff | 200; revision #2 is current and authored by that member; revision #1 is unchanged; history lists #2, #1 |
| **AC-14-03** | a save is rejected (invalid link, cutoff passed, or Feedback already recorded) | the error of F-05; the number of revisions is unchanged |
| **AC-14-04** | two concurrent first-submits for one (Milestone, Team) | both 200; exactly one Submission; revisions are exactly {#1, #2} |
| **AC-14-05** | the assigned Supervisor records Feedback after revision #2 | 201; Feedback `revisionNumber = 2`; GET feedback returns the same |
| **AC-14-05b** | the Supervisor records Feedback **while** a member saves (race) | Feedback links to the revision that is current after both finish; a save that loses to the Feedback gets 409 `FEEDBACK_RECORDED` |
| **AC-14-06** | assigned Supervisor / other-team Student / other Supervisor / anonymous read the history | 200 / 404 / 404 / 401 |
| **AC-14-07** | any attempt to modify or delete a revision (`PUT`/`DELETE /api/milestones/:id/revisions/1`) | 404 (no route); revision unchanged |
| **AC-14-08** | a save inside the grace window (after the deadline, before the cutoff) | the new revision has `late: true`; earlier pre-deadline revisions stay `late: false` |
| **AC-14-09** | migration M2 runs on a database with Sprint-1 Submissions/Feedback | every pre-existing Submission has a current revision #1 equal to its content; every pre-existing Feedback links to it; no Sprint-1 row changes |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-14-01 | AC-14-01 | API/DB | fresh Milestone (future deadline), Alice | PUT valid → GET revisions | 1 revision, #1, current, content = body, author Alice |
| TEST-14-02 | AC-14-02 | API/DB | after TEST-14-01 | Bob PUT new content → GET revisions | #2 (Bob) current, #1 unchanged, order [2,1]; submission `currentRevisionNumber = 2` |
| TEST-14-03 | AC-14-03 | API/DB | Milestone with 1 revision | PUT bad link; clock ≥ cutoff PUT; Feedback then PUT | 422 / 422 `CUTOFF_PASSED` / 409; revision count stays 1 (then 1) |
| TEST-14-04 | AC-14-04 | API/DB | fresh Milestone | two concurrent PUTs (Alice, Bob) | both 200; 1 Submission row; revision numbers sorted = [1, 2] |
| TEST-14-05 | AC-14-05 | API/DB | Milestone with revisions #1, #2 | supervisor POST feedback; GET feedback | `revisionNumber = 2` in both |
| TEST-14-05b | AC-14-05b | API/DB | 15× fresh Milestone with revision #1 | `Promise.all([Bob PUT, Supervisor POST feedback])` | feedback 201; save 200 or 409; `feedback.revisionNumber = submission.currentRevisionNumber` |
| TEST-14-06 | AC-14-06 | API | Milestone of Team Alpha with a revision | GET revisions as Prof. Somchai, Charlie, Dr. Ann, no cookie | 200, 404, 404, 401 |
| TEST-14-07 | AC-14-07 | API | revision #1 exists | PUT / DELETE `/revisions/1` | 404; GET history unchanged |
| TEST-14-08 | AC-14-08 | API/DB | Milestone with grace 24 h; save at `D − 1 ms`, save at `D` | GET revisions | #1 `late: false`, #2 `late: true` |
| TEST-14-09 | AC-14-09 | DB (migration) | local DB at Sprint-1/Lab-7 schema with seeded Submissions/Feedback | `prisma migrate deploy`; SQL checks | `count(Submission where currentRevisionId is null) = 0`; content equal; Feedback linked; repeated on production after deploy (post-deploy check) |
| TEST-14-U1 | BR-18 | Unit | `nextRevisionNumber([])`, `([1,2,3])` | call | 1, 4 |

## 5. Definition of Done
Sprint 2 DoD + : RED tests for AC-14-01/02/04/05 committed before the implementation; concurrency proven
against the DB unique constraint (both 200, numbers {1,2}); migration M2 applied locally from the previous
release schema and on production with the backfill check recorded; Sprint-1 Submission/Feedback tests still
green; UI history visible on both detail pages.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). |
| 0.2 | 2026-11-29 | team | **Amended after teammate review of PR #69:** AC-14-05b / TEST-14-05b — Feedback recorded concurrently with a save must link to the final current revision; POST feedback takes the Submission row lock. Reproduced RED before the fix. |
