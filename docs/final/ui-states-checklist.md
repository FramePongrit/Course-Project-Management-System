# F-R4 — UI States & Mobile Layout Checklist (AC-R-04 / TEST-R-04)

- **Issue:** [#86](https://github.com/FramePongrit/Course-Project-Management-System/issues/86)
- **Contract:** [`docs/sprints/sprint-3/F-R-hardening.md`](../sprints/sprint-3/F-R-hardening.md) (AC-R-04 / TEST-R-04)
- **Audited release / commit:** `v3.0.0-rc1` (`main` @ `152ffb5`, `sprint-03` @ `3cc9b26`, Cloud Run revision `s87d9c6b4-00014-xbv`)
- **Date (ICT):** 2026-12-10
- **Auditor:** Supanut (`@Beethoven190`)
- **Code freeze note:** Zero changes to `src/`, `client/`, `prisma/`, or dependencies, preserving the partner UAT acceptance on `v3.0.0-rc1`.

**Evidence types used below:**
- **screenshot** — captured at 375×812 px into [`docs/final/ui-states/`](ui-states/) (`scrollWidth === 375 <= clientWidth === 375` verified on every page).
- **E2E** — automated Playwright assertion in `tests/e2e/ui-states.spec.ts` (all 10 pages at 375 px + empty & error states) and `tests/e2e/layout.spec.ts` (`TEST-45-01/02` at 375 px for Student Dashboard & Supervisor Project Detail; `TEST-42-02` at 867 px for Supervisor Milestone Detail).
- **code inspection** — verified directly in `client/src/pages/*.tsx` at `152ffb5` (used for transient loading states and non-captured error/empty branches).

---

## 1. Per-Page UI States Checklist (All 10 Pages)

| # | Page & Route | Component | Loading state | Empty state | Error state | ICT / Time labels | Keyboard & Labels | 375 px Mobile (`scrollWidth <= clientWidth`) |
|---|--------------|-----------|---------------|-------------|-------------|-------------------|-------------------|----------------------------------------------|
| 1 | **Login** `/login` | `LoginPage.tsx` | ✅ `"Signing in..."` *(code inspection)* | N/A (form only) | ✅ `.alert-danger` *(code inspection)* | N/A | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/01-login-375.png))* |
| 2 | **Activate Account** `/activate` | `ActivatePage.tsx` | ✅ `"Activating..."` *(code inspection)* | ✅ Missing-token invalid-link state *(screenshot)* | ✅ `.alert-danger` *(code inspection)* | N/A | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/02-activate-375.png))* |
| 3 | **Student Dashboard** `/dashboard` | `StudentDashboard.tsx` | ✅ `"Loading project dashboard..."` *(code inspection)* | ✅ `"You are not a member of any team yet."` & 0-milestone state *(code inspection)* | ✅ `.alert-danger` *(code inspection)* | ✅ `Asia/Bangkok` `(ICT)` *(screenshot + code inspection)* | ✅ Native `<Link>` nav *(code inspection)* | ✅ 375/375 *(E2E `ui-states` + `TEST-45-01` + [screenshot](ui-states/03-student-dashboard-375.png))* |
| 4 | **Student Milestone Detail** `/milestones/:id` | `StudentMilestoneDetail.tsx` | ✅ `"Loading milestone..."` + `"Submitting..."` *(code inspection)* | ✅ No submission yet → submit form; empty revisions *(screenshot + code inspection)* | ✅ `"Milestone not found"` *(E2E + [screenshot](ui-states/11-error-milestone-not-found-375.png))* | ✅ `Asia/Bangkok` `(ICT)` *(screenshot + code inspection)* | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/04-student-milestone-375.png))* |
| 5 | **Supervisor Projects** `/projects` | `SupervisorProjects.tsx` | ✅ `"Loading assigned projects..."` + `"Creating..."` *(code inspection)* | ✅ 0-projects empty state *(E2E + [screenshot](ui-states/12-empty-supervisor-projects-375.png))* | ✅ `.alert-danger` *(code inspection)* | N/A | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/05-supervisor-projects-375.png))* |
| 6 | **Supervisor Project Detail** `/projects/:id` | `SupervisorProjectDetail.tsx` | ✅ `"Loading project..."` + `"Creating..."` *(code inspection)* | ✅ 0-milestones empty state *(code inspection)* | ✅ `.alert-danger` *(code inspection)* | ✅ `Asia/Bangkok` `(ICT)` + `(your local time)` *(screenshot + code inspection)* | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E `ui-states` + `TEST-45-02` + [screenshot](ui-states/06-supervisor-project-detail-375.png))* |
| 7 | **Supervisor Milestone Detail** `/supervisor/milestones/:id` | `SupervisorMilestoneDetail.tsx` | ✅ `"Loading milestone details..."` + `"Saving..."` / `"Recording Feedback..."` *(code inspection)* | ✅ No submission yet notice; F-15 Locked notice *(code inspection)* | ✅ `.alert-danger` *(code inspection)* | ✅ `Asia/Bangkok` `(ICT)` + `(your local time)` *(screenshot + code inspection)* | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E `ui-states` + [screenshot](ui-states/07-supervisor-milestone-375.png))* |
| 8 | **Supervisor Teams** `/teams` | `SupervisorTeams.tsx` | ✅ `"Loading teams..."` + `"Creating..."` *(code inspection)* | ✅ Empty teams / empty members states *(code inspection)* | ✅ `.alert-danger` *(code inspection)* | N/A | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/08-supervisor-teams-375.png))* |
| 9 | **Supervisor Invitations** `/invitations` | `SupervisorInvitations.tsx` | ✅ `"Loading invitations..."` + `"Creating..."` *(code inspection)* | ✅ Empty invitations table state *(code inspection)* | ✅ `.alert-danger` *(code inspection)* | ✅ `Asia/Bangkok` `(ICT)` on `expiresAt` *(screenshot + code inspection)* | ✅ `<label htmlFor>` + `<form>` *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/09-supervisor-invitations-375.png))* |
| 10 | **Supervisor Progress Board & Summary** `/board` | `SupervisorBoard.tsx` | ✅ `"Loading summary..."` + `"Loading board..."` *(code inspection)* | ✅ `"No missed milestones..."` & `"No milestones match these filters."` *(screenshot + code inspection)* | ✅ Separate `.alert-danger` for summary & board *(code inspection)* | ✅ `Asia/Bangkok` `(ICT)` *(screenshot + code inspection)* | ✅ `<label htmlFor>` on all 3 filter `<select>`s *(code inspection)* | ✅ 375/375 *(E2E + [screenshot](ui-states/10-supervisor-board-375.png))* |

---

## 2. Automated E2E Spec & Screenshots

- **New Playwright spec (`tests/e2e/ui-states.spec.ts`, included in `npm run test:e2e`):** opens all 10 pages at `375×812` px against a fresh seeded PostgreSQL database, asserts `document.documentElement.scrollWidth <= document.documentElement.clientWidth` on each, verifies the error state (`11-error-milestone-not-found-375.png`) and the empty state (`12-empty-supervisor-projects-375.png`), and saves screenshots into `docs/final/ui-states/`.
- **Screenshot provenance:**
  - **Current 12 screenshots** in `docs/final/ui-states/` were regenerated by Frame (`@FramePongrit`) on 2026-12-10 00:54 ICT. They come from `npx playwright test tests/e2e/ui-states.spec.ts` at `b424aed`, run against a fresh `SEED_RESET` on local PostgreSQL 16 (port 5433) with the client built from the same commit. Result: **1 passed (9.2 s)**, all 12 views `scrollWidth <= clientWidth` at 375 px.
  - They replace the first set from `6090d41`, which was captured against mocked API responses because no local PostgreSQL was available. That set was not real seeded data (e.g. the board showed one milestone).
  - The same spec also runs against seeded PostgreSQL in CI as part of `npm run test:e2e` (`test-and-docker`: 13/13 E2E passed on `b424aed`).

---

## 3. Defects & Known Usability Limitations

- **Defects found:** None.
- **Known usability limitation (no code change due to `v3.0.0-rc1` freeze):** At 375 px mobile width, the page itself has no horizontal overflow (`scrollWidth === 375 <= clientWidth === 375`), but the Progress Board table (`/board`) requires horizontal scrolling inside its `.table-scroll` container to view the Milestone and Status columns.

---

### Sign-off
- **Result:** **PASS** (AC-R-04 / TEST-R-04)
- **Signed by:** Supanut (`@Beethoven190`) on 2026-12-10 against `v3.0.0-rc1` (`152ffb5` / `sprint-03` @ `3cc9b26`).
