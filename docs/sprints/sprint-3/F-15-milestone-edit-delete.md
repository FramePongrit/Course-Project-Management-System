# F-15 — Milestone Edit / Delete
**Sprint 3** · Realizes FR-13, FR-14, BR-08, BR-03, BR-04, BR-21 · Depends on: F-04, F-05 · Status at D2: **Planned** · Owner: Frame · target 6 Dec

## 1. Feature SDS

### Behavior & workflow
The assigned Supervisor edits (name, description, deadline, grace period) or deletes a Milestone of a supervised
Project **only while the Team has no Submission for that Milestone** (BR-08 — "until the Team's first
Submission exists"; one Team per Project, so this is the Milestone's only Team). After the first Submission the
Milestone is locked: edit and delete are rejected. Deleting removes the Milestone permanently (it has no
Submission or Feedback by definition).

### Business rules / validation
- **BR-08** Submission exists for (Milestone, Team) → 409 `MILESTONE_LOCKED` (edit and delete).
- Edit is a partial update; the same validation as creation applies to the provided fields: name trimmed 1–200
  and unique within the Project (**BR-04** → 409 `CONFLICT`); description ≤ 2000; deadline must be in the future
  at the time of the edit (**BR-03** → 422); gracePeriodHours integer 0–72 (**BR-21** → 422). Empty body → 422.
- A changed deadline/grace changes the cutoff and status immediately (derived, F-07).
- The lock check and the write run in one transaction (a Submission arriving concurrently wins or loses cleanly).

### Permissions
Assigned Supervisor → allowed; Student → 403; other Supervisor → 404; anonymous → 401.

## 2. UI / API / data spec
| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| PATCH | `/api/milestones/:id` | any of `{ name, description, deadline, gracePeriodHours }` | `200 { milestone }` (as GET) | 401; 403; 404; 409 `MILESTONE_LOCKED` / `CONFLICT`; 422 |
| DELETE | `/api/milestones/:id` | — | `204` | 401; 403; 404; 409 `MILESTONE_LOCKED` |

UI: Supervisor Milestone detail gets **Edit** (form prefilled) and **Delete** (confirm) while unlocked; when
locked the buttons are replaced by "Locked — the team has submitted". No schema change.

## 3. Acceptance Criteria
| AC | Given / When | Then |
|----|--------------|------|
| **AC-15-01** | unlocked Milestone; Supervisor edits name + deadline | 200; persisted; GET shows new values and recomputed cutoff/status |
| **AC-15-02** | unlocked Milestone; Supervisor deletes | 204; GET → 404; not in progress/board |
| **AC-15-03** | Milestone with a Submission; edit or delete | 409 `MILESTONE_LOCKED`; unchanged |
| **AC-15-04** | new deadline in the past / grace 73 / empty name / empty body | 422; unchanged |
| **AC-15-05** | rename to another Milestone's name in the same Project | 409 `CONFLICT` |
| **AC-15-06** | edit grace 0 → 24 on an Open Milestone whose deadline has not passed | cutoff = deadline + 24 h |
| **AC-15-07** | Student edit/delete; other Supervisor; anonymous | 403; 404; 401 |
| **AC-15-08** | concurrent: Student first-submits while Supervisor deletes | either submit 200 and delete 409, or delete 204 and submit 404 — never both succeed |
| **AC-15-09** | regression: Milestone creation (F-04) and Sprint-1 tests | unchanged, green |

## 4. Software Test Specification
| Test | AC | Level | Action | Expected |
|------|----|-------|--------|----------|
| TEST-15-01 | AC-15-01 | API/DB | PATCH name+deadline; GET | 200; values persisted |
| TEST-15-02 | AC-15-02 | API/DB | DELETE; GET; GET progress | 204; 404; absent |
| TEST-15-03 | AC-15-03 | API/DB | PUT submission then PATCH / DELETE | 409 ×2; row unchanged |
| TEST-15-04 | AC-15-04 | API | four invalid PATCH bodies | 422 |
| TEST-15-05 | AC-15-05 | API | PATCH duplicate name | 409 |
| TEST-15-06 | AC-15-06 | API+Unit | PATCH grace; GET | cutoff +24 h |
| TEST-15-07 | AC-15-07 | API | Alice; Dr. Ann; no cookie | 403; 404; 401 |
| TEST-15-08 | AC-15-08 | API/DB | `Promise.all([PUT submission, DELETE])` ×10 | never 200 + 204 together |
| TEST-15-09 | AC-15-09 | suite | full `npm test` + E2E | green |

## 5. Definition of Done
Sprint 2 DoD (branch base `sprint-03`) + RED tests for BR-08 lock and concurrency before implementation.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (planned for Sprint 3). |
