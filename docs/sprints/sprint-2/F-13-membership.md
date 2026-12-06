# F-13 — Membership Management
**Sprint 2** · Realizes FR-09, BR-12, BR-17 · Depends on: F-10 (Memberships), F-11 (Teams list) ·
Issue [#66](https://github.com/FramePongrit/Course-Project-Management-System/issues/66) · Owner: Supanut

## 1. Feature SDS

### Behavior & workflow
The assigned Supervisor removes a Student's Membership from a Team **until the Team's first Submission
exists** (any Milestone). After removal the Student's account stays ACTIVE but belongs to no Team: from the
next request on (the auth middleware reloads the Membership from the database on every request) the Student
no longer sees or changes that Team's Project, Milestones, Submissions or Feedback (BR-17). Once the Team has a
Submission, Membership is **locked** and removal is rejected.

### Business rules / validation
- **BR-12** Team has ≥ 1 Submission → 409 `MEMBERSHIP_LOCKED`; Membership unchanged.
- The check and the delete run in one transaction.
- Removing an unknown Membership id → 404.
- Re-joining a Team after removal is out of scope in Sprint 2 (F-09 D-11 — disclosed limitation).

### Permissions
Supervisor of the Membership's Team → allowed. Student → 403. Other Supervisor → 404. Anonymous → 401.

## 2. UI / API / data spec

### API
| Method | Path | Success | Errors |
|--------|------|---------|--------|
| DELETE | `/api/memberships/:id` | `204` | 401; 403; 404; 409 `MEMBERSHIP_LOCKED` |

`membershipId` values come from GET `/api/teams` (F-11).

### UI
Teams page members table: **Remove** button per member (confirm dialog). Hidden and replaced by a "Locked —
the team has submitted" note when `locked`; the backend rejects anyway (BR-17). Student dashboard with no Team
shows "You are not a member of any team yet."

### Data
No schema change (the Membership row is deleted; the User remains).

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-13-01** | Team without Submissions; Supervisor removes a member | 204; Membership row gone; User still ACTIVE; GET /api/teams no longer lists the member |
| **AC-13-02** | after AC-13-01 the removed Student calls GET /api/me and GET /api/projects/:teamProject | `teamId` absent; 404 |
| **AC-13-03** | Team with a Submission (Team Alpha) | 409 `MEMBERSHIP_LOCKED`; Membership unchanged |
| **AC-13-04** | other Supervisor (Dr. Ann) removes a Team Alpha member; unknown id | 404; 404 |
| **AC-13-05** | Student DELETE; anonymous | 403; 401 |
| **AC-13-06** | removing the same Membership twice | 204 then 404 |
| **AC-13-07** | (TD-03, Sprint 3 #84) a Student first-submits while the Supervisor removes that Student's Membership | either submit 200 and remove 409, or remove 204 and submit 404: never both, never a 5xx |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-13-01 | AC-13-01 | API/DB | Team + Project created via API, a Student user + Membership created in the test (Prisma) | DELETE | 204; DB membership null; user ACTIVE |
| TEST-13-02 | AC-13-02 | API | after TEST-13-01, student cookie obtained before removal | GET /me, GET project | no teamId; 404 |
| TEST-13-03 | AC-13-03 | API/DB | Bob's membership in Team Alpha | DELETE as Somchai | 409; row still exists |
| TEST-13-04 | AC-13-04 | API | Dr. Ann; random id | DELETE | 404; 404 |
| TEST-13-05 | AC-13-05 | API | Alice; no cookie | DELETE | 403; 401 |
| TEST-13-06 | AC-13-06 | API | removable membership | DELETE twice | 204, 404 |
| TEST-13-07 | AC-13-07 | API/DB | 20 fresh one-member Teams, each with a future Milestone | `Promise.all([PUT submission, DELETE membership])` | each pair 200/409 or 404/204, and the DB matches |

## 5. Definition of Done
Sprint 2 DoD + : RED tests for BR-12 and the post-removal access loss (cross-feature with F-02) before implementation.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). |
| 0.2 | 2026-12-06 | Frame (with AI assistance) (#84) | TD-03 resolved: AC-13-07/TEST-13-07 added. Removal takes the shared Team-row lock (`src/services/locks.ts`, `FOR NO KEY UPDATE`) before the BR-12 check, and PUT submission re-checks the submitter's Membership under the same lock. RED `7e17ee8` (reproduced 200/204), GREEN `2e645d7`. |
