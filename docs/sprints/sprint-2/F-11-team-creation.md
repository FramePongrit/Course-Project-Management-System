# F-11 — Team Creation
**Sprint 2** · Realizes FR-07, FR-10 (Supervisor view of Teams), BR-13, BR-17 · Depends on: F-01, F-02 ·
Issue [#65](https://github.com/FramePongrit/Course-Project-Management-System/issues/65) · Owner: Supanut

## 1. Feature SDS

### Behavior & workflow
A Supervisor creates a Team by name; the Team is **automatically assigned to that Supervisor**
(`supervisorId` = the caller from the server session — never from the body). The Supervisor lists their own
Teams with members, the Team's Project (if any) and whether Membership is **locked** (the Team has a Submission,
BR-12). A Team created here has no Project yet; F-12 attaches one. Students are added only through Invitations
(F-09/F-10).

### Business rules / validation
- **BR-13** Team name unique within the course offering (single offering in this product) — DB unique on
  `Team.name`; compared after trimming, case-sensitive → duplicate 409 `CONFLICT`. Concurrent duplicates: one
  201, the other 409 (Prisma `P2002` mapped to 409).
- `name` trimmed 1–100 characters → else 422 `VALIDATION`; nothing persisted.
- **BR-17** the list shows only the caller's Teams.

### Permissions
Supervisor → allowed. Student → 403. Anonymous → 401.

## 2. UI / API / data spec

### API
| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| POST | `/api/teams` | `{ name }` | `201 { team: { id, name, supervisorId, createdAt } }` | 401; 403; 409 `CONFLICT`; 422 `VALIDATION` |
| GET | `/api/teams` | — | `200 { teams: [ { id, name, createdAt, locked, project: { id, name } \| null, members: [ { membershipId, userId, name, email, studentId } ] } ] }` sorted by name | 401; 403 |

### UI
New Supervisor page **/teams** (header link "Teams"): "Create team" form (name); list of own Teams as cards
showing project name (or "No project yet"), a **Locked** badge when `locked`, and the members table (F-13
adds the Remove button, F-09 adds invitations). Loading / empty ("You have no teams yet") / error states.

### Data
No schema change (Team already has `name @unique` and `supervisorId`).

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-11-01** | Supervisor creates Team "Team X-<unique>" | 201; persisted with `supervisorId` = caller; appears in GET /api/teams |
| **AC-11-02** | name already used (by any Supervisor), incl. with surrounding spaces | 409 `CONFLICT`; no second Team |
| **AC-11-03** | name empty / only spaces / 101 characters | 422 `VALIDATION`; nothing persisted |
| **AC-11-04** | body contains `supervisorId` of another Supervisor | ignored — the Team belongs to the caller |
| **AC-11-05** | Student POST or GET; anonymous | 403; 401 |
| **AC-11-06** | Prof. Somchai lists Teams | only his Teams (Team Alpha + his new ones; never Team Beta); Team Alpha `locked: true` with members Alice and Bob |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-11-01 | AC-11-01 | API/DB | Prof. Somchai | POST unique name; GET teams | 201; DB row supervisorId = Somchai; listed |
| TEST-11-02 | AC-11-02 | API/DB | existing name | POST same name, POST `"  name  "` | 409 both; count 1 |
| TEST-11-03 | AC-11-03 | API | — | POST "", "   ", 101 chars | 422; count unchanged |
| TEST-11-04 | AC-11-04 | API/DB | — | POST with `supervisorId: <Dr. Ann>` | 201; DB supervisorId = Somchai |
| TEST-11-05 | AC-11-05 | API | Alice; no cookie | POST, GET | 403; 401 |
| TEST-11-06 | AC-11-06 | API | seed | GET as Somchai | no Team Beta; Team Alpha locked, 2 members |

## 5. Definition of Done
Sprint 2 DoD + : RED tests for BR-13 and ownership before implementation; Teams page usable by a Supervisor.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). |
