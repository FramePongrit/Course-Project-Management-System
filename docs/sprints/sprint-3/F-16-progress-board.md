# F-16 — Supervisor Progress Board
**Sprint 3** (delivered for Deliverable 2) · Realizes FR-22, BR-16, BR-17, BR-22 · Depends on: F-07 (status),
F-08 (progress), F-12 (Projects) · Issue [#67](https://github.com/FramePongrit/Course-Project-Management-System/issues/67) · Owner: Supanut

## 1. Feature SDS

### Behavior & workflow
A Supervisor sees **one board across all their assigned Projects**: one row per (Project, Milestone) with the
Team, deadline, submission cutoff, derived status and the Late flag of the current Submission. The board can
be filtered by **Project**, **Team** and **Milestone status**; filters combine with AND. Status is computed by
the same `deriveStatus` function as F-07/F-08 with the same server clock, so a Milestone shows the same status
on the board and on the Project progress page. No numeric score or percentage (as F-08).

```
GET /api/board?projectId&teamId&status ─► Supervisor? ─► validate status ─► filter ids ∈ own Projects/Teams?
   ─► load own Projects ⨝ Milestones ⨝ (Submission, Feedback of the Project's Team)
   ─► deriveStatus(now) per row ─► apply status filter ─► sort by deadline, then project name
```

### Business rules / validation
- **BR-17** only Projects whose Team is supervised by the caller; a `projectId`/`teamId` filter that is not
  the caller's (or unknown) → 404 (no disclosure).
- **BR-16** status from `deriveStatus` (Open, Submitted, Awaiting Feedback, Completed, Missed) — never stored.
- `status` must be one of the five exact values (URL-encoded, e.g. `Awaiting%20Feedback`) → else 422 `VALIDATION`.
- **BR-22** `late` = current Submission's `lastUpdatedAt ≥ deadline`; `null` when there is no Submission.
- The response includes the filter option lists (own Projects and Teams) for the UI.

### Permissions
Supervisor → own data only. Student → 403. Anonymous → 401.

## 2. UI / API / data spec

### API
| Method | Path | Success | Errors |
|--------|------|---------|--------|
| GET | `/api/board?projectId=&teamId=&status=` (all optional) | `200 { rows: [ { projectId, projectName, teamId, teamName, milestoneId, milestoneName, deadline, gracePeriodHours, submissionCutoff, status, late } ], options: { projects: [ { id, name } ], teams: [ { id, name } ], statuses: [ … 5 values ] } }` | 401; 403; 404 (filter id not own); 422 `VALIDATION` (status) |

### UI
New Supervisor page **/board** (header link "Board"): three selects (Project, Team, Status; "All" default)
that update the query; a table with Project, Team, Milestone (link to the Supervisor Milestone detail),
Deadline (ICT), Cutoff shown as "Cutoff (+Nh)" from `gracePeriodHours` (when grace > 0), Status badge, Late badge. Empty state "No milestones match these
filters." Loading and error states.

### Data
No schema change; read-only.

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-16-01** | Prof. Somchai opens the board without filters | 200; rows for every Milestone of his Projects only; none of Dr. Ann's Projects |
| **AC-16-02** | filter `projectId` = one own Project | only that Project's rows |
| **AC-16-03** | filter `teamId` = one own Team | only rows of that Team's Project |
| **AC-16-04** | filter `status=Missed` (and each other status) | only rows whose derived status equals it |
| **AC-16-05** | combined `projectId` + `status` | rows satisfying both; none → `rows: []` with 200 |
| **AC-16-06** | `status=Late` or `status=missed` | 422 `VALIDATION` |
| **AC-16-07** | `projectId`/`teamId` of Dr. Ann's Project/Team, or unknown id | 404 |
| **AC-16-08** | Student; anonymous | 403; 401 |
| **AC-16-09** | cross-feature: for each row, status and late equal the values in GET /api/projects/:id/progress at the same clock; after a Student submits to an Open Milestone, the board shows Submitted | equal; Submitted |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-16-01 | AC-16-01 | API | seed + FixedClock | GET /api/board as Somchai | every row's projectId ∈ Somchai's projects; no row of "Smart Campus Transit" (Dr. Ann) |
| TEST-16-02 | AC-16-02 | API | second own Project created via F-12 or Prisma | GET ?projectId | all rows that project |
| TEST-16-03 | AC-16-03 | API | as above | GET ?teamId | all rows that team |
| TEST-16-04 | AC-16-04 | API | Milestones in four states created in test (past w/o submission, submitted, feedback, open) | GET ?status=each | each filtered set exact |
| TEST-16-05 | AC-16-05 | API | — | GET ?projectId&status=Completed on a project without completed | 200 `[]` |
| TEST-16-06 | AC-16-06 | API | — | GET ?status=Late, ?status=missed | 422 |
| TEST-16-07 | AC-16-07 | API | Team Beta / its project; random id | GET | 404 |
| TEST-16-08 | AC-16-08 | API | Alice; no cookie | GET | 403; 401 |
| TEST-16-09 | AC-16-09 | API | Open Milestone created in test | compare board vs progress; Alice PUT; GET board | equal; Submitted |
| TEST-16-U1 | AC-16-04/06 | Unit | `parseBoardStatus` / `filterRows` | valid, invalid, undefined | value / error / no filter |

## 5. Definition of Done
Sprint 2 DoD + : RED tests for ownership filtering and status filter before implementation; board page
demonstrated with screenshots for D2; cross-feature consistency test (AC-16-09) green.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). |
| 0.2 | 2026-11-29 | team | **Amended after teammate review of PR #68 (note 1):** each board row also returns `gracePeriodHours`, so the UI renders "Cutoff (+Nh)" like the CR-01 views without diffing timestamps. |
