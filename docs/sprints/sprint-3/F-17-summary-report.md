# F-17 — Supervisor Summary / Report
**Sprint 3** · Realizes FR-23, BR-16, BR-17 · Depends on: F-07, F-16 (board row builder) · Status at D2: **Planned** → **Implemented** on branch `81-f17-summary-report` (Issue #81) · Owner: Supanut · target 6 Dec

## 1. Feature SDS
A Supervisor sees a summary of all assigned Projects: **counts of Milestones by status** (all five statuses,
zeros included), the **counts per Project**, and the **list of Missed Milestones** (Project, Team, Milestone,
deadline). It reuses the F-16 row builder and the same clock, so totals equal the number of board rows and
each count equals the board filtered by that status. Read-only; no percentage or score.

Rules: BR-17 own Projects only; BR-16 derived status. Permissions: Supervisor; Student 403; anonymous 401.

## 2. UI / API / data spec
| Method | Path | Success | Errors |
|--------|------|---------|--------|
| GET | `/api/board/summary` | `200 { totals: { Open, Submitted, "Awaiting Feedback", Completed, Missed }, byProject: [ { projectId, projectName, teamName, counts: {…} } ], missed: [ { projectName, teamName, milestoneId, milestoneName, deadline } ] }` | 401; 403 |

UI: a **Summary** section at the top of the /board page (five count tiles and a "Missed milestones" list with
links). No schema change.

## 3. Acceptance Criteria
| AC | Given / When | Then |
|----|--------------|------|
| **AC-17-01** | Somchai requests the summary | totals cover all five statuses; sum = number of board rows |
| **AC-17-02** | each status | `totals[s]` = number of board rows with `status=s` |
| **AC-17-03** | a Missed Milestone exists | it appears in `missed`; non-missed ones do not |
| **AC-17-04** | Dr. Ann's Milestones | never counted for Somchai |
| **AC-17-05** | Supervisor with no Projects | all zeros, empty lists, 200 |
| **AC-17-06** | Student; anonymous | 403; 401 |

## 4. Software Test Specification
| Test | AC | Level | Action | Expected |
|------|----|-------|--------|----------|
| TEST-17-01 | AC-17-01 | API | GET summary + GET board | sum = rows.length |
| TEST-17-02 | AC-17-02 | API | per status compare with board filter | equal |
| TEST-17-03 | AC-17-03 | API/DB | past Milestone without Submission created in test | listed in `missed` |
| TEST-17-04 | AC-17-04 | API | Somchai summary vs Ann's project ids | absent |
| TEST-17-05 | AC-17-05 | API | supervisor created in test, no teams | zeros |
| TEST-17-06 | AC-17-06 | API | Alice; no cookie | 403; 401 |

## 5. Definition of Done
Sprint 2 DoD (base `sprint-03`) + consistency with F-16 proven by test.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (planned for Sprint 3). |
| 0.2 | 2026-12-06 | Supanut (with AI assistance) (#81) | Status → Implemented on `81-f17-summary-report` (PR #92). Tests: `tests/api/board-summary.test.ts` (TEST-17-01…06), `tests/unit/board-summary.test.ts` (TEST-17-U1/U2). |
