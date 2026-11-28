# CR-01 — UI task (owner: @Beethoven190) · reviewer: @FramePongrit

Issue [#49](https://github.com/FramePongrit/Course-Project-Management-System/issues/49) · tracker [#52](https://github.com/FramePongrit/Course-Project-Management-System/issues/52) · PRs into `sprint-01`, each with `Refs #52 (U<n>), #49`.

The server work (schema, rules, API) is delivered in separate slices S1–S4 under #51. **You only change `client/` (and, for U4, one E2E spec).** Do not touch `src/`, `prisma/`, existing tests, or `docs/sprints`.

## 0. Four small PRs (one behavior each)

| PR | Branch | Scope | Depends on (server) |
|---|---|---|---|
| **U1** | `49-lab7-u1-create-form` | `client/src/api.ts` (`createMilestone` payload gets `gracePeriodHours?: number`), `client/src/types.ts`, the grace field in the create-milestone form (`SupervisorProjectDetail.tsx`), and the submission cutoff shown next to the deadline when `gracePeriodHours > 0` in the supervisor milestone table **and** in `StudentDashboard.tsx` | S1 |
| **U2** | `49-lab7-u2-student-banner` | `StudentMilestoneDetail.tsx`: form open until the cutoff, grace banner | S2 |
| **U3** | `49-lab7-u3-late-badge` | `LateBadge` component; Late badge on `StudentMilestoneDetail.tsx` and `SupervisorMilestoneDetail.tsx`; cutoff on the supervisor milestone page | S4 |
| **U4** *(optional)* | `49-lab7-u4-e2e` | `tests/e2e/grace.spec.ts` — commit it first as `[RED]` against the client without U2/U3, then it passes | U2, U3 |

Start U1 as soon as PR #50 is merged. Every PR must work when the server fields are still missing (`gracePeriodHours ?? 0`, `submissionCutoff ?? deadline`, `late ?? false`), so the PRs can be merged in any order. Open a PR as soon as its slice is done; do not wait to combine slices.

## 1. The API you build against (contract, reviewed in PR #50)

`gracePeriodHours` is a whole number 0–72 (default 0). `submissionCutoff = deadline + gracePeriodHours h`. `late` is computed by the server.

**POST `/api/projects/:id/milestones`** — request adds an optional field:
```json
{ "name": "Demo", "description": "", "deadline": "2026-12-01T09:00:00.000Z", "gracePeriodHours": 24 }
```
422 `VALIDATION` for `-1`, `73`, `1.5`, `"24"`, `null` (the form must show the server message).

**Milestone objects** (POST response, GET `/api/milestones/:id`, GET `/api/projects/:id/milestones`, GET `/api/projects/:id/progress`) gain:
```json
{ "gracePeriodHours": 24, "submissionCutoff": "2026-12-02T09:00:00.000Z", "deadline": "2026-12-01T09:00:00.000Z", "status": "Open" }
```

**Every Submission object** (PUT/GET submission, GET milestone, and the `submission` embedded in `/progress`) gains:
```json
{ "title": "…", "lastUpdatedAt": "2026-12-01T09:30:00.000Z", "late": true }
```

`status` already accounts for the grace period — **do not recompute it in the client**.

## 2. What to build (details)

| File | Change |
|---|---|
| `client/src/api.ts` | `createMilestone(projectId, data)` — `data` type adds `gracePeriodHours?: number` |
| `client/src/types.ts` | `Milestone`: `gracePeriodHours: number`, `submissionCutoff: string`. `Submission`: `late: boolean` |
| `SupervisorProjectDetail.tsx` | number input **"Grace period (hours, 0–72)"**, `min=0 max=72 step=1`, default `0`, sent as a **number** (not a string); table shows `formatICT(m.submissionCutoff)` next to the deadline only when `gracePeriodHours > 0` |
| `StudentDashboard.tsx` | same cutoff display next to the deadline when `gracePeriodHours > 0` |
| `StudentMilestoneDetail.tsx` | `isCutoffPassed` (line ~96) uses `milestone.submissionCutoff`, not `deadline`. While `deadline ≤ now < submissionCutoff` the form stays **enabled** with a banner: *"Deadline passed — late submissions are accepted until {cutoff in ICT} and will be marked Late."* After the cutoff the form is disabled with the existing cutoff message. **Late** badge next to "Last saved" when `submission.late` |
| `SupervisorMilestoneDetail.tsx` | **Late** badge next to the submission when `submission.late`; cutoff shown when `gracePeriodHours > 0`; "Missed" wording keeps working (the server decides the status) |
| `client/src/components/` | small `LateBadge` component reused by both detail pages; reuse the existing badge styles in `index.css` |

Rules of thumb: reuse `formatICT`, keep user-entered text classes (`user-text`) as they are (#45), no new libraries.

## 3. Run locally

```bash
docker run -d --name cpms-ui-db -e POSTGRES_USER=cpms -e POSTGRES_PASSWORD=cpms-ci -e POSTGRES_DB=cpms -p 5433:5432 postgres:16-alpine
export DATABASE_URL="postgresql://cpms:cpms-ci@localhost:5433/cpms?schema=public" DEMO_USER_PASSWORD=local-demo-only
npx prisma migrate deploy && npm run prisma:seed
npm run dev          # API on :8080 + Vite dev server (proxies /api to :8080)
```
Pull the server slice you depend on from `sprint-01` once it is merged to see real data.

Accounts: supervisor `prof.somchai@university.ac.th`, students `alice@student.university.ac.th` / `bob@…` (Team Alpha). Password = your local `DEMO_USER_PASSWORD`.

## 4. Done when (checklist for each PR description)

- [ ] `npx tsc -p tsconfig.json --noEmit` passes
- [ ] The PR contains only its own slice (see the table in §0)
- [ ] U1: create with grace 0, 24 and an invalid value (server error shown inline); cutoff shown only when grace > 0
- [ ] U2: before deadline → normal; inside grace → banner + form enabled; after cutoff → form disabled
- [ ] U3: **Late** badge on both detail pages after a save inside the grace window
- [ ] `npm run test:e2e` still passes (existing specs unchanged)
- [ ] 1–2 screenshots attached for the behavior of the slice
- [ ] U4 only: the spec is committed first as `[RED]` (fails because the banner/badge are missing), then green

Commit style used in this repo: `feat(ui): … (#52, #49)`, test-first commits marked `[RED]` / `[GREEN]`.
