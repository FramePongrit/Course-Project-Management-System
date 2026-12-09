# Sprint 3 Engineering Contracts — Index
**Product:** CPMS · Sprint 3 "Completion and hardening" · progress at Deliverable 2 (29 Nov) → release candidate `v3.0.0-rc1` (9 Dec) → final release by **13 Dec**

| Feature | Contract | Realizes | AC | Tests | Status (RC, 10 Dec) | Owner |
|---------|----------|----------|----|-------|--------------|-------|
| F-15 Milestone edit/delete | [F-15-milestone-edit-delete.md](F-15-milestone-edit-delete.md) | FR-13, FR-14, BR-08 | AC-15-01…09 | TEST-15-01…09 | **Accepted** — #80 → PR #90; RC · PC-04/05 · UAT-09 | Frame |
| F-16 Supervisor progress board | [F-16-progress-board.md](F-16-progress-board.md) | FR-22, BR-16, BR-17 | AC-16-01…09 | TEST-16-01…09 | **Accepted** — Issue [#67](https://github.com/FramePongrit/Course-Project-Management-System/issues/67) → PR #73, released in `v2.0.0-sprint2`; RC · UAT-10 | Supanut |
| F-17 Supervisor summary/report | [F-17-summary-report.md](F-17-summary-report.md) | FR-23, BR-16, BR-17 | AC-17-01…06 | TEST-17-01…06 | **Accepted** — #81 → PR #92; RC · PC-06 · UAT-10 | Supanut |
| F-R Hardening responsibility | [F-R-hardening.md](F-R-hardening.md) | NFR-01…NFR-10 | AC-R-01…07 | TEST-R-01…07 | **Tested** AC-R-01…06 (PRs #95, #94, #99, #98, final regression); AC-R-07 after the `v3.0.0` deploy | both |

Status vocabulary (used in the D2 report and kept current here): **Planned** (contract only) · **In progress**
(branch/PR open) · **Implemented** (merged into `sprint-02`/`sprint-03`) · **Tested** (all AC tests executed and
passing on a recorded commit) · **Accepted** (released on `main` and deployed).

The Sprint 2 DoD ([sprint-2/README.md](../sprint-2/README.md#definition-of-done-sprint-2)) applies, with branch
base `sprint-03` for work after the Sprint 2 release. F-16 is delivered on `sprint-02` because Deliverable 2
requires one implemented, tested Sprint 3 workflow in the candidate.

## Sprint 3 work plan (5–13 Dec)

Agreed 2026-12-05. Issues and statuses are tracked on the GitHub Project board **CPMS** (#4), which has a
*Target date* field per card. Branch base for all work: `sprint-03` (created from `main` @ `3b4ab65`, `v2.1.0-d2`).

### Work split
| Issue | Work | AC / NFR | Owner | Target |
|-------|------|----------|-------|--------|
| [#80](https://github.com/FramePongrit/Course-Project-Management-System/issues/80) | F-15 Milestone edit/delete (S1 edit/delete, S2 BR-08 lock, S3 UI) | AC-15-01…09 | Frame | 7 Dec |
| [#81](https://github.com/FramePongrit/Course-Project-Management-System/issues/81) | F-17 Supervisor summary/report | AC-17-01…06 | Supanut | 7 Dec |
| [#82](https://github.com/FramePongrit/Course-Project-Management-System/issues/82) | F-R1 route-table authorization test (also covers AC-02-02…05) | AC-R-01/02, NFR-01/02 | Frame | 7 Dec |
| [#83](https://github.com/FramePongrit/Course-Project-Management-System/issues/83) | F-R2 failure handling + derived-status test (AC-07-06) | AC-R-03, NFR-08 | Supanut | 7 Dec |
| [#84](https://github.com/FramePongrit/Course-Project-Management-System/issues/84) | TD-03 membership race: shared Team-row lock | BR-12 | Frame | 7 Dec |
| [#85](https://github.com/FramePongrit/Course-Project-Management-System/issues/85) | F-R3 performance measurement (`scripts/perf.ts`, p95) | AC-R-05, NFR-05 | Supanut | 8 Dec |
| [#86](https://github.com/FramePongrit/Course-Project-Management-System/issues/86) | F-R4 UI states checklist (loading/empty/error, 375 px) | AC-R-04 | Supanut | 8 Dec |
| [#87](https://github.com/FramePongrit/Course-Project-Management-System/issues/87) | F-R5 docs + security hygiene; final SRS/features/SDS/traceability | NFR-03, NFR-06 | Frame | 8 Dec (traceability results 11 Dec) |
| [#88](https://github.com/FramePongrit/Course-Project-Management-System/issues/88) | Release RC → independent UAT re-test → final tag, deploy, durability check | AC-R-06/07, NFR-04 | both | 11 Dec |
| [#89](https://github.com/FramePongrit/Course-Project-Management-System/issues/89) | Final report PDF + demo video | — | both | 13 Dec |

Every feature PR is reviewed by the other student before it is merged into `sprint-03`.

### Day-by-day schedule
| Day (ICT) | Frame | Supanut | Checkpoint |
|-----------|-------|---------|------------|
| Sat 5 Dec | Branch, issues, board; F-15 S1–S3 → PR #90 | Read F-17 contract; start RED tests | Ask the partner team for a UAT slot |
| Sun 6 Dec | TD-03 (#84) RED/GREEN | F-17 server RED → GREEN; review PR #90 | PR #90 merged |
| Mon 7 Dec | R1 route-table authorization test (#82) | F-17 UI; R2 (#83); review Frame's PRs | All features merged into `sprint-03` |
| Tue 8 Dec | R5 docs + security (#87) | R3 performance (#85); R4 UI states (#86) | **Feature freeze (evening)** |
| Wed 9 Dec | Written pre-deploy notice → release PR → `v3.0.0-rc1` → deploy → production checks | UAT cases UAT-07…10; test the partner's release | RC deployed; partner UAT starts |
| Thu 10 Dec | Defect fixes (RED → GREEN) | Partner re-test; collect UAT records | UAT re-test done |
| Fri 11 Dec (done 10 Dec) | **Final tag `v3.0.0`** → deploy → production checks → restart/redeploy durability → regression on the tag | Traceability v0.5 with final results | Final release on `main`; no pushes to `main` after this |
| Sat 12 Dec | Record the demo video together (≤ 4 min); build the report | Report sections + AI-use statement | Video uploaded (unlisted) |
| Sun 13 Dec | Review the PDF and submit before 18:00 | Review the PDF | **Submitted** (deadline 23:59) |

**Cut line if behind on 8 Dec**, dropped in this order: R4 UI polish → R3 measurement (reported as INCOMPLETE) →
F-17 UI. Never dropped: F-15 and F-17 server behavior (baseline FR-13, FR-14, FR-23), R1, the durability check
and independent UAT. Unfinished work is reported as INCOMPLETE, not as technical debt.


---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Sprint 3 contract index and status vocabulary. |
| 0.2 | 2026-11-29 | team (#76) | F-16 status updated to Accepted (PR #73, `v2.0.0-sprint2`). |
| 0.3 | 2026-12-05 | Frame (with AI assistance) (#87) | Sprint 3 work plan: work split with issues, owners and target dates; day-by-day schedule; cut line. |
| 0.4 | 2026-12-10 | Frame (with AI assistance) (#87) | Statuses at the release candidate `v3.0.0-rc1` (F-15, F-17 Accepted; F-R Tested except AC-R-06/07). |
