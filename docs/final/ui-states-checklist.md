# F-R4 — UI States & Mobile Layout Checklist (AC-R-04 / TEST-R-04)

- **Issue:** [#86](https://github.com/FramePongrit/Course-Project-Management-System/issues/86)
- **Contract:** [`docs/sprints/sprint-3/F-R-hardening.md`](../sprints/sprint-3/F-R-hardening.md) (AC-R-04 / TEST-R-04)
- **Audited release / commit:** `v3.0.0-rc1` (`main` @ `152ffb5`, `sprint-03` @ `3cc9b26`, Cloud Run revision `s87d9c6b4-00014-xbv`)
- **Date (ICT):** 2026-12-10
- **Auditor:** Supanut (`@Beethoven190`)
- **Code freeze note:** Audit only — **zero** changes to `src/`, `client/`, `prisma/`, or dependencies, preserving the partner UAT acceptance (`10/10 PASS`) on `v3.0.0-rc1`.

---

## 1. Per-Page UI States Checklist (All 10 Pages)

| # | Page & Route | Component | Loading state | Empty state | Error state | ICT / Time labels | Keyboard & Labels | 375 px Mobile |
|---|--------------|-----------|---------------|-------------|-------------|-------------------|-------------------|---------------|
| 1 | **Login** `/login` | `LoginPage.tsx` | ✅ Submit disabled + `"Signing in..."` | N/A (form only) | ✅ `.alert-danger` on invalid credentials / network error | N/A | ✅ `<label htmlFor>` + native `<form>` | ✅ Single-column `.card` |
| 2 | **Activate Account** `/activate?token=` | `ActivatePage.tsx` | ✅ Submit disabled + `"Activating..."` | ✅ Missing-token state handled (shows invalid-link guidance) | ✅ `.alert-danger` on password mismatch / invalid or expired token | N/A | ✅ `<label htmlFor>` + native `<form>` | ✅ Single-column `.card` |
| 3 | **Student Dashboard** `/student` | `StudentDashboard.tsx` | ✅ `"Loading dashboard..."` | ✅ `"You are not a member of any team yet."` & empty milestones state | ✅ `.alert-danger` on load failure | ✅ `Asia/Bangkok` + `(ICT)` on deadlines & cutoffs | ✅ Native `<Link>` navigation (no form) | ✅ Verified in `layout.spec.ts` (375 px) |
| 4 | **Student Milestone Detail** `/student/milestones/:id` | `StudentMilestoneDetail.tsx` | ✅ `"Loading milestone details..."` + `"Submitting..."` | ✅ No submission yet → submit form; empty revision history handled | ✅ `.alert-danger` on 404 / validation / cutoff error | ✅ `Asia/Bangkok` + `(ICT)` on deadline, cutoff, grace banner & revisions | ✅ `<label htmlFor>` + native `<form>` | ✅ Responsive form & cards |
| 5 | **Supervisor Projects** `/projects` | `SupervisorProjects.tsx` | ✅ `"Loading projects..."` + `"Creating..."` | ✅ Empty assigned-projects message when supervisor has 0 projects | ✅ `.alert-danger` on load / create failure | N/A | ✅ `<label htmlFor>` + native `<form>` | ✅ Responsive grid & cards |
| 6 | **Supervisor Project Detail** `/projects/:id` | `SupervisorProjectDetail.tsx` | ✅ `"Loading project details..."` + `"Creating..."` | ✅ Empty milestones message when project has 0 milestones | ✅ `.alert-danger` on load / create failure | ✅ `Asia/Bangkok` + `(ICT)` on deadlines & cutoffs; `(your local time)` on input | ✅ `<label htmlFor>` + native `<form>` | ✅ Verified in `layout.spec.ts` (375 px) |
| 7 | **Supervisor Milestone Detail** `/supervisor/milestones/:id` | `SupervisorMilestoneDetail.tsx` | ✅ `"Loading milestone details..."` + `"Saving..."` / `"Recording..."` | ✅ No submission yet notice; F-15 `"Locked — the team has submitted..."` notice | ✅ `.alert-danger` on edit / delete / feedback / lock conflict | ✅ `Asia/Bangkok` + `(ICT)` on deadline, cutoff & revisions; `(your local time)` on edit input | ✅ `<label htmlFor>` + native `<form>` | ✅ Verified in `layout.spec.ts` (375 px) |
| 8 | **Supervisor Teams** `/teams` | `SupervisorTeams.tsx` | ✅ `"Loading teams..."` + `"Creating..."` | ✅ Empty teams list & empty members list per team | ✅ `.alert-danger` on create / remove / lock failure | N/A | ✅ `<label htmlFor>` + native `<form>` | ✅ `.table-scroll`, `minmax(0, 1fr)`, `flexWrap: "wrap"` (375 px verified in D2) |
| 9 | **Supervisor Invitations** `/invitations` | `SupervisorInvitations.tsx` | ✅ `"Loading invitations..."` + `"Creating..."` | ✅ Empty invitations table message | ✅ `.alert-danger` on domain / conflict / revoke failure | ✅ `Asia/Bangkok` + `(ICT)` on `expiresAt` / `createdAt` | ✅ `<label htmlFor>` + native `<form>` | ✅ `.table-scroll` + wrapping header |
| 10 | **Supervisor Progress Board & Summary** `/board` | `SupervisorBoard.tsx` | ✅ `"Loading summary..."` + `"Loading board..."` | ✅ `"No missed milestones across your assigned projects."` & `"No milestones match these filters."` | ✅ Separate `.alert-danger` for summary & board errors | ✅ `Asia/Bangkok` + `(ICT)` on deadlines & cutoffs | ✅ `<label htmlFor>` on all 3 filter `<select>`s | ✅ `auto-fit` tiles (`minmax(120px, 1fr)`) + `.table-scroll` |

---

## 2. Automated & Manual Evidence Referenced

- **Automated 375 px & 1280 px layout regression (`tests/e2e/layout.spec.ts`):**
  - `TEST-42-01` / `TEST-42-02`: no horizontal overflow (`scrollWidth <= clientWidth`) with 200/2000-character unbroken strings.
  - `TEST-45-01` / `TEST-45-02`: short UI words stay whole at 375 px and 1280 px.
  - All 12 Playwright E2E tests pass on `v3.0.0-rc1` (`sprint-03` @ `0714a76` / `152ffb5`).
- **Partner UAT confirmation (`docs/final/uat-handoff.md`, PR #97):**
  - Independent UAT team (YaWan) executed UAT-01…UAT-10 on `v3.0.0-rc1` (`s87d9c6b4-00014-xbv`) with **10/10 PASS, Accepted**.

---

## 3. Defects Found

- **None.** All 10 pages implement loading, empty (where applicable), and error states, use ICT timezone labels on displayed timestamps, provide keyboard-reachable labeled forms, and avoid horizontal overflow at 375 px.

---

### Sign-off
- **Result:** **PASS** (AC-R-04 / TEST-R-04)
- **Signed by:** Supanut (`@Beethoven190`) on 2026-12-10 against `v3.0.0-rc1` (`152ffb5` / `sprint-03` @ `3cc9b26`).
