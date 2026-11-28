# CR-01 — UI task (owner: @Beethoven190) · reviewer: @FramePongrit

Issue [#49](https://github.com/FramePongrit/Course-Project-Management-System/issues/49) · branch `49-lab7-grace-ui` (from `sprint-01` after this contract PR is merged) · PR into `sprint-01` with `Refs #49`.

The server work (schema, rules, API) is done in a separate PR (`49-lab7-grace-server`). **You only change `client/` (and optionally one E2E test).** Do not touch `src/`, `prisma/`, existing tests, or the docs under `docs/sprints`.

## 1. The API you build against (contract, already reviewed)

`gracePeriodHours` is a whole number 0–72 (default 0). `submissionCutoff = deadline + gracePeriodHours h`. `late` is computed by the server.

**POST `/api/projects/:id/milestones`** — request adds an optional field:
```json
{ "name": "Demo", "description": "", "deadline": "2026-12-01T09:00:00.000Z", "gracePeriodHours": 24 }
```
422 `VALIDATION` for `-1`, `73`, `1.5`, `"24"`, `null` (the form must show the server message).

**GET `/api/milestones/:id`, GET `/api/projects/:id/milestones`, GET `/api/projects/:id/progress`** — each milestone gains:
```json
{ "gracePeriodHours": 24, "submissionCutoff": "2026-12-02T09:00:00.000Z", "deadline": "2026-12-01T09:00:00.000Z", "status": "Open" }
```

**PUT / GET submission** — the submission gains:
```json
{ "title": "…", "lastUpdatedAt": "2026-12-01T09:30:00.000Z", "late": true }
```

`status` already accounts for the grace period — **do not recompute it in the client**.

## 2. What to build

| File | Change |
|---|---|
| `client/src/types.ts` | `Milestone`: `gracePeriodHours: number`, `submissionCutoff: string`. `Submission`: `late: boolean` |
| `client/src/pages/SupervisorProjectDetail.tsx` | "Create Milestone" form: number input **"Grace period (hours, 0–72)"**, `min=0 max=72 step=1`, default `0`, sent as a **number** (not a string); milestone table shows the cutoff (`formatICT(m.submissionCutoff)`) next to the deadline only when `gracePeriodHours > 0` |
| `client/src/pages/StudentMilestoneDetail.tsx` | `isCutoffPassed` (line ~96) must use `milestone.submissionCutoff`, not `deadline`. While `deadline ≤ now < submissionCutoff` the form stays **enabled** and shows a banner: *"Deadline passed — late submissions are accepted until {cutoff in ICT} and will be marked Late."* After the cutoff the form is disabled with the existing cutoff message. Show a **Late** badge next to "Last saved" when `submission.late` |
| `client/src/pages/SupervisorMilestoneDetail.tsx` | **Late** badge next to the submission when `submission.late`; show the cutoff when `gracePeriodHours > 0`; the "Missed" wording keeps working (the server decides the status) |
| `client/src/components/` | optional small `LateBadge` component, reused by both detail pages; reuse the existing badge styles in `index.css` |

Rules of thumb: reuse `formatICT`, keep user-entered text classes (`user-text`) as they are (#45), no new libraries.

## 3. Run locally

```bash
docker run -d --name cpms-ui-db -e POSTGRES_USER=cpms -e POSTGRES_PASSWORD=cpms-ci -e POSTGRES_DB=cpms -p 5433:5432 postgres:16-alpine
export DATABASE_URL="postgresql://cpms:cpms-ci@localhost:5433/cpms?schema=public" DEMO_USER_PASSWORD=local-demo-only
npx prisma migrate deploy && npm run prisma:seed
npm run dev          # API on :8080 + Vite dev server (proxies /api to :8080)
```
Until the server PR is merged the API does not return the new fields; the client code must not crash when they are missing (treat `gracePeriodHours ?? 0` and `submissionCutoff ?? deadline`), and you can pull the server branch once it is pushed.

Accounts: supervisor `prof.somchai@university.ac.th`, students `alice@student.university.ac.th` / `bob@…` (Team Alpha). Password = your local `DEMO_USER_PASSWORD`.

## 4. Done when (checklist for the PR description)

- [ ] `npx tsc -p tsconfig.json --noEmit` passes
- [ ] Supervisor can create a milestone with grace 0, 24 and an invalid value (server error shown inline)
- [ ] Student sees: before deadline → normal; inside grace → banner + form enabled; after cutoff → form disabled
- [ ] **Late** badge on both detail pages after a save inside the grace window
- [ ] `npm run test:e2e` still passes (existing specs unchanged)
- [ ] Screenshots (3) attached: banner, Late badge, create form
- [ ] *(optional, if time)* `tests/e2e/grace.spec.ts`: create a milestone with a past deadline and grace 24 via the API fixtures used in `tests/e2e/sprint1.spec.ts`, submit as a student, expect the banner and the Late badge — commit it first as `[RED]` against the unmodified client

Commit style used in this repo: `feat(ui): … (#49)`, test-first commits marked `[RED]` / `[GREEN]`.
