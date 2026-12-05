# Sprint 3 Engineering Contracts — Index
**Product:** CPMS · Sprint 3 "Completion and hardening" · progress at Deliverable 2 (29 Nov) → final release by **13 Dec**

| Feature | Contract | Realizes | AC | Tests | Status at D2 | Owner |
|---------|----------|----------|----|-------|--------------|-------|
| F-15 Milestone edit/delete | [F-15-milestone-edit-delete.md](F-15-milestone-edit-delete.md) | FR-13, FR-14, BR-08 | AC-15-01…09 | TEST-15-01…09 | **In progress** — Issue #80, branch `80-f15-milestone-edit-delete` | Frame |
| F-16 Supervisor progress board | [F-16-progress-board.md](F-16-progress-board.md) | FR-22, BR-16, BR-17 | AC-16-01…09 | TEST-16-01…09 | **Accepted** — Issue [#67](https://github.com/FramePongrit/Course-Project-Management-System/issues/67) → PR #73, released in `v2.0.0-sprint2`, production checks PD-40…43 | Supanut |
| F-17 Supervisor summary/report | [F-17-summary-report.md](F-17-summary-report.md) | FR-23, BR-16, BR-17 | AC-17-01…06 | TEST-17-01…06 | **Planned** | Supanut |
| F-R Hardening responsibility | [F-R-hardening.md](F-R-hardening.md) | NFR-01…NFR-10 | AC-R-01…07 | TEST-R-01…07 | **Planned** (partly continuous) | both |

Status vocabulary (used in the D2 report and kept current here): **Planned** (contract only) · **In progress**
(branch/PR open) · **Implemented** (merged into `sprint-02`/`sprint-03`) · **Tested** (all AC tests executed and
passing on a recorded commit) · **Accepted** (released on `main` and deployed).

The Sprint 2 DoD ([sprint-2/README.md](../sprint-2/README.md#definition-of-done-sprint-2)) applies, with branch
base `sprint-03` for work after the Sprint 2 release. F-16 is delivered on `sprint-02` because Deliverable 2
requires one implemented, tested Sprint 3 workflow in the candidate.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Sprint 3 contract index and status vocabulary. |
| 0.2 | 2026-11-29 | team (#76) | F-16 status updated to Accepted (PR #73, `v2.0.0-sprint2`). |
