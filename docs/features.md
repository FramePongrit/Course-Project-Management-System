# Feature Inventory
**Product:** Course Project Management System (CPMS) · Final delivery baseline (release candidate `v3.0.0-rc1`, 9 Dec 2026)

Each feature has a stable ID, the requirements it realizes, its dependencies, and the sprint that
implements and verifies it. Full per-feature engineering contracts live in
[`docs/sprints/sprint-1/`](sprints/sprint-1/), [`docs/sprints/sprint-2/`](sprints/sprint-2/) and
[`docs/sprints/sprint-3/`](sprints/sprint-3/). The requirement-level matrix is in
[`docs/traceability.md`](traceability.md).

## Foundation (cross-cutting, established in Sprint 1)

| ID | Feature | Realizes | Depends on | Sprint |
|----|---------|----------|-----------|:--:|
| **F-01** | **Authentication** — login, logout, current-user identity; email + bcrypt password; JWT httpOnly cookie session. | FR-01, FR-02, FR-03, BR-14, BR-15 | — | 1 |
| **F-02** | **Authorization & ownership** — server-side role and record-ownership enforcement middleware/guards (cross-cutting responsibility used by every protected endpoint). | BR-17, NFR-01, NFR-02 | F-01 | 1 |
| **F-03** | **Seed data** — Course offering, Supervisors, Students, Teams, Memberships, Projects, and demo Milestones (incl. one past-deadline Milestone, A-06). | A-01..A-07 | schema | 1 |

## Sprint 1 — domain slice

| ID | Feature | Realizes | Depends on | Sprint |
|----|---------|----------|-----------|:--:|
| **F-04** | **Milestone creation** — Supervisor creates a Milestone (name, description, future deadline) for a supervised Project; immutable in Sprint 1. | FR-11, FR-12, BR-03, BR-04, BR-08, BR-19 | F-01, F-02, F-03 | 1 |
| **F-05** | **Submission create/overwrite** — Student of the owning Team submits/overwrites title, description, link before cutoff; one current record per Team/Milestone; audit fields. | FR-15, FR-16, BR-01, BR-02, BR-07, NFR-08, NFR-10 | F-04 | 1 |
| **F-06** | **Feedback recording** — assigned Supervisor records one immutable Feedback once a Submission exists. | FR-18, FR-19, BR-05, BR-06, BR-18 | F-05 | 1 |
| **F-07** | **Milestone status derivation** — compute Open / Submitted / Awaiting Feedback / Completed / Missed. | FR-20, BR-16, BR-19 | F-04, F-05, F-06 | 1 |
| **F-08** | **Project progress view** — list a Project's Milestones with derived status, no percentage. | FR-21, FR-10 | F-07 | 1 |

## Sprint 2 — core expansion

| ID | Feature | Realizes | Depends on | Sprint |
|----|---------|----------|-----------|:--:|
| **F-09** | **Supervisor Invitation** — create/list/revoke a single-use, 48h, university-domain invitation to an assigned Team; token stored only as a hash; activation link shown once. | FR-04, FR-05, BR-09, BR-10, BR-11, BR-12 | F-01, F-02 | 2 |
| **F-10** | **Student account activation** — accept an Invitation: set password, create Membership, account → ACTIVE. | FR-06, BR-11, BR-12, BR-14, BR-15 | F-09 | 2 |
| **F-11** | **Team creation** — Supervisor creates a Team, auto-assigned to self; unique name; lists own Teams with members and lock state. | FR-07, FR-10, BR-13 | F-01, F-02 | 2 |
| **F-12** | **Project creation with Team** — Supervisor creates a Project together with a new assigned Team (or for an own Team without a Project). | FR-08, BR-13 | F-11 | 2 |
| **F-13** | **Membership management** — Supervisor removes a Membership before the Team's first Submission; lock after. | FR-09, BR-12 | F-10 | 2 |
| **F-14** | **Submission revisions** — each submit/resubmit creates an immutable numbered revision; newest is current; Feedback linked to the current revision. Evolves F-05. Migration M2. | FR-17, BR-18, BR-07, NFR-10 | F-05 | 2 |

## Sprint 3 — completion, reporting, hardening

| ID | Feature | Realizes | Depends on | Sprint |
|----|---------|----------|-----------|:--:|
| **F-15** | **Milestone edit/delete** — Supervisor edits (name, description, deadline, grace period) or deletes a Milestone until the Team's first Submission exists; then `409 MILESTONE_LOCKED`. Shared Team-row lock with first Submission. | FR-13, FR-14, BR-08, BR-03, BR-04, BR-21 | F-04, F-05 | 3 |
| **F-16** | **Supervisor progress board** — cross-project board filtered by Project, Team, Milestone status. *(The meaningful Sprint 3 workflow demonstrated at Deliverable 2; reuses F-07.)* | FR-22 | F-07, F-08 | 3 |
| **F-17** | **Supervisor summary/report** — counts by all five statuses (total and per Project) and the list of Missed Milestones across assigned Projects; same rows and clock as F-16. | FR-23, BR-16, BR-17 | F-07, F-16 | 3 |
| **F-R** | **Hardening responsibility** — route-table authorization review, failure handling, UI states at 375 px, performance measurement, security hygiene, regression suite, durability check. *(Responsibility, not a user feature.)* | NFR-01..NFR-10 | all | 3 |

## Reserved for group labs (kept out of the feature backlog)

| Lab | Due | Note |
|-----|-----|------|
| Lab 5 | 15 Nov | Containerize the accepted Sprint 1 release, CI/CD quality gate, GCP deploy. Verifies NFR-06, NFR-04 (redeploy). |
| Lab 6 | 22 Nov | Cross-team UAT + defect fix on the released version. |
| Lab 7 | 29 Nov | One approved change to an **already-implemented** behavior/rule (e.g. a late-submission grace period) + regression. **Candidate changes are deliberately not placed in any sprint backlog**, so Lab 7 changes existing behavior rather than shipping a planned feature. |

## Final status (release candidate `v3.0.0-rc1`, 9 Dec 2026)

Status vocabulary:
- **Planned** — contract only.
- **In progress** — work has started.
- **Implemented** — merged.
- **Tested** — all AC tests executed and passing on a recorded commit.
- **Accepted** — released on `main`, deployed, post-deploy checked and accepted by the independent UAT team.

Per-AC detail: [`traceability.md`](traceability.md).

**RC** = `v3.0.0-rc1` (`152ffb5`), revision `s87d9c6b4-00014-xbv`, production check 9/9, UAT 10/10 (Team YaWan,
2026-12-09). **Final** = tag `v3.0.0`: same application code as the RC, regression re-run on the final tree (Vitest 178/178 ×3, E2E 13/13, perf p95 ≤ 17.9 ms).

| Feature | Contract | Issue → PR (author → reviewer) | Status | Release / evidence |
|---------|----------|-------------------------------|--------|--------------------|
| F-01…F-08 | [sprint-1](sprints/sprint-1/) | Sprint 1 (#1, #2 …), CR-01 #49 → #50, #53–#60 | **Accepted** | `v1.0.0-sprint1`, `v1.1.0-lab7`; regression green on RC · UAT-01…06 re-test |
| F-09 Invitation | [F-09](sprints/sprint-2/F-09-invitation.md) v0.3 | #64 → #70 (Frame → Supanut) | **Accepted** | `v2.0.0-sprint2` · RC · UAT-07 |
| F-10 Activation | [F-10](sprints/sprint-2/F-10-activation.md) v0.2 | #64 → #70 (Frame → Supanut) | **Accepted** | `v2.0.0-sprint2` · RC · UAT-07 |
| F-11 Team creation | [F-11](sprints/sprint-2/F-11-team-creation.md) | #65 → #71 (Supanut → Frame) | **Accepted** | `v2.0.0-sprint2` · RC · UAT-07, 09 |
| F-12 Project + Team | [F-12](sprints/sprint-2/F-12-project-creation.md) | #65 → #71 (Supanut → Frame) | **Accepted** | `v2.0.0-sprint2` · RC · UAT-07 |
| F-13 Membership | [F-13](sprints/sprint-2/F-13-membership.md) v0.2 | #66 → #72 (Supanut → Frame); TD-03 #84 → #93 (Frame → Supanut) | **Accepted** (TD-03 resolved) | `v2.0.0-sprint2`; TD-03 fix in RC · UAT-09 |
| F-14 Revisions + M2 | [F-14](sprints/sprint-2/F-14-submission-revisions.md) v0.2 | #63 → #69, #74 (Frame → Supanut) | **Accepted** | `v2.0.0-sprint2` · RC · UAT-08 |
| F-15 Milestone edit/delete | [F-15](sprints/sprint-3/F-15-milestone-edit-delete.md) v0.2 | #80 → #90 (Frame → Supanut) | **Accepted** | RC · PC-04/05 · UAT-09 |
| F-16 Progress board | [F-16](sprints/sprint-3/F-16-progress-board.md) v0.2 | #67 → #73 (Supanut → Frame) | **Accepted** | `v2.0.0-sprint2` · RC · UAT-10 |
| F-17 Summary/report | [F-17](sprints/sprint-3/F-17-summary-report.md) | #81 → #92 (Supanut → Frame) | **Accepted** | RC · PC-06 · UAT-10 |
| F-R Hardening | [F-R](sprints/sprint-3/F-R-hardening.md) v0.2 | #82 → #95 (Frame → Supanut), #83 → #94, #85 → #98, #86 → #99 (Supanut → Frame), #87 (Frame) | **Tested** (AC-R-01…06); AC-R-07 after the `v3.0.0` deploy | RC (R-01…03) and `sprint-03` (R-04, R-05; no app-code change) |

## Coverage summary

- **Implemented and verified:** every baseline FR and BR is realized by F-01…F-17, and every implemented AC is verified by an executed test (exceptions in traceability §5).
- **Open debt:**
  - **TD-04:** a repeated `?status=` is ignored instead of rejected.
  - **TD-05:** dependency advisories, see `docs/final/security-hygiene.md`.
  - **D-11:** an ACTIVE account cannot be re-invited.
- **No baseline requirement is uncovered.**
- **Approved scope change:** **D-08** moved Milestone edit/delete (F-15) from Sprint 2 to Sprint 3. Sprint 3 added or removed no requirement.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-07 | team | Initial feature inventory. |
| 0.2 | 2026-11-07 | team | F-15 Milestone edit/delete allocated to Sprint 3 (D-08). |
| 0.3 | 2026-11-29 | team (#76) | **Deliverable 2:** current baseline wording, Sprint 2 feature rows as built, status table per feature (contract, Issue→PR, status, release). |
| 0.4 | 2026-12-10 | Frame (with AI assistance) (#87) | **Final (RC):** F-15/F-17/F-R rows as built; final status table with Issue→PR, reviewers and RC/UAT evidence; open debt listed. |
