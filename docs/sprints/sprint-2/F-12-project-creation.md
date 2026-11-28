# F-12 — Project + Team Creation
**Sprint 2** · Realizes FR-08, BR-13, BR-17 · Depends on: F-11 · Issue
[#65](https://github.com/FramePongrit/Course-Project-Management-System/issues/65) · Owner: Supanut

## 1. Feature SDS

### Behavior & workflow
A Supervisor creates a Project **together with a new Team** assigned to themselves (FR-08) — one request, one
database transaction: either both rows are created or neither. As a convenience the Supervisor may instead
attach the Project to one of their **own Teams that has no Project yet** (created with F-11). A Team has at
most one Project (`Project.teamId` unique, ADR-0001). The new Project immediately appears in the Supervisor's
Projects list, and Milestones can be created on it (F-04).

### Business rules / validation
- Exactly one of `teamName` (new Team) or `teamId` (existing own Team) → else 422 `VALIDATION`.
- `name` trimmed 1–200; `description` ≤ 2000 (default ""); `teamName` trimmed 1–100 → else 422.
- **BR-13** `teamName` already used → 409 `CONFLICT`; **no Project is created** (transaction).
- `teamId` not found or not the caller's → 404; that Team already has a Project → 409 `CONFLICT`.
- Supervisor identity from the session only (BR-17).

### Permissions
Supervisor → allowed. Student → 403. Anonymous → 401.

## 2. UI / API / data spec

### API
| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| POST | `/api/projects` | `{ name, description?, teamName }` **or** `{ name, description?, teamId }` | `201 { project: { id, name, description, teamId, teamName } }` | 401; 403; 404 (teamId); 409 `CONFLICT`; 422 `VALIDATION` |

### UI
Supervisor **Projects** page: "New project" form (project name, description, new team name); on success the
list refreshes and links to the Project detail. On the **Teams** page a Team without a Project shows
"Create project for this team" (uses `teamId`).

### Data
No schema change.

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-12-01** | Supervisor posts `{ name, description, teamName: <new> }` | 201; Project and Team persisted; Team.supervisorId = caller; Project listed in GET /api/projects and GET /api/projects/:id = 200 |
| **AC-12-02** | `teamName` already exists | 409 `CONFLICT`; no Project and no Team created |
| **AC-12-03** | own Team without Project via `teamId` | 201; Project attached to that Team |
| **AC-12-04** | `teamId` of a Team that already has a Project | 409 `CONFLICT` |
| **AC-12-05** | `teamId` of another Supervisor's Team / unknown id | 404 |
| **AC-12-06** | both or neither of teamName/teamId; empty name; description 2001 chars | 422 `VALIDATION`; nothing persisted |
| **AC-12-07** | Student POST; anonymous; and the created Project is not visible to another Supervisor (GET /api/projects/:id) | 403; 401; 404 |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-12-01 | AC-12-01 | API/DB | Somchai | POST with new teamName; GET list; GET detail; POST milestone on it | 201; listed; 200; milestone 201 |
| TEST-12-02 | AC-12-02 | API/DB | existing Team name | POST | 409; Project count with that name = 0 |
| TEST-12-03 | AC-12-03 | API/DB | Team made with POST /api/teams | POST `{teamId}` | 201; project.teamId = id |
| TEST-12-04 | AC-12-04 | API | Team Alpha (has project) | POST `{teamId: alpha}` | 409 |
| TEST-12-05 | AC-12-05 | API | Team Beta (Dr. Ann) as Somchai; random id | POST | 404 both |
| TEST-12-06 | AC-12-06 | API | — | four invalid bodies | 422; nothing persisted |
| TEST-12-07 | AC-12-07 | API | Alice; no cookie; Dr. Ann | POST; POST; GET detail of the new project | 403; 401; 404 |

## 5. Definition of Done
Sprint 2 DoD + : atomicity (AC-12-02) proven against the DB; new Project usable end to end (Milestone creation).

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). |
