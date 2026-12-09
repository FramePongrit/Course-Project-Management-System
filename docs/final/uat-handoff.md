# Final delivery — independent UAT re-test handoff (Product Team: CPMS)

Course Project Management System (CPE 334 Theme 6). This document is everything the UAT team needs to
re-test the **Final release candidate** without a verbal explanation. It extends the Lab 6 handoff
(`docs/labs/lab-06/uat-cases.md`): **UAT-01…06 are re-tests** of the Lab 6 cases, updated for the current
UI wording, and **UAT-07…10 are new** for the Sprint 2 and Sprint 3 features.

## 1. Release under test

| Item | Value |
|------|-------|
| Repository | https://github.com/FramePongrit/Course-Project-Management-System |
| Release under test | tag **`v3.0.0-rc1`** → `main` @ `152ffb5` (release PR #96, 2026-12-09) |
| Deployed Cloud Run revision | **`s87d9c6b4-00014-xbv`** (Deploy demo run 48320660236, image `sha256:7b605f85…eaae`); our post-deploy check: 9/9 PASS |
| URL | https://s87d9c6b4-4d7hbszvwq-as.a.run.app |
| Browser | Any current Chrome / Edge / Firefox; times are shown in ICT (UTC+7) |
| Test window | 2026-12-09 evening → 2026-12-10 |

**If login fails with an error or the pages show "Failed to load…"**, the course cloud may have paused
our database to save cost. This is not a defect of the product. Tell us in the chat and we will restart
the database within a few minutes.

**Scope (all three sprints).**
- Sprint 1: F-01 Authentication, F-02 Authorization, F-04 Milestone creation, F-05 Submission, F-06 Feedback, F-07 Milestone status, F-08 Project progress.
- Lab 7 change CR-01: a grace period of 0–72 hours per Milestone.
- Sprint 2: F-09 Invitation, F-10 Student activation, F-11/F-12 Team and Project creation, F-13 Membership removal, F-14 Submission revisions.
- Sprint 3: F-15 Milestone edit/delete, F-16 Progress board, F-17 Summary.

Contracts are in `docs/sprints/sprint-1/`, `sprint-2/` and `sprint-3/`.

**Out of scope (not a defect if absent).**
- Deleting submissions or revisions; grades and percentages; notifications; admin features (excluded in the SRS).
- E-mail delivery of invitations. The activation link is shown to the supervisor once, by design (F-09).

## 2. Test accounts

All accounts are synthetic. **The password is sent privately** through our team chat; it is not in this
document or in Git. All seeded accounts share the same password.

| Label | Role | Login email | Team / Project |
|-------|------|-------------|----------------|
| SUP-A | Supervisor | `prof.somchai@university.ac.th` | Team Alpha — "Course Project Management System" |
| SUP-B | Supervisor | `dr.ann@university.ac.th` | Team Beta — "Smart Campus Transit" |
| STU-A1 | Student | `alice@student.university.ac.th` | Team Alpha |
| STU-A2 | Student | `bob@student.university.ac.th` | Team Alpha |
| STU-B1 | Student | `charlie@student.university.ac.th` | Team Beta |
| STU-NEW | Student | created by you in UAT-07 (`uat-<run>@student.university.ac.th`) | `UAT <RUN> Team` |

- Use separate browser profiles (or one normal and one private window) when a case needs two users.
- Click **Logout** (top right) when switching users in the same window.
- **Supervisor navigation** (top bar): **Projects · Teams · Board · Invitations**. A project opens with **View Project →**; a milestone opens with **Inspect / Feedback**.
- **Student navigation:** a milestone opens with **View / Submit** on the dashboard.

## 3. Data setup, run tag and cleanup

- The cloud database is shared and **persistent**; there is no reset button.
- Every name you type contains a **run tag** `<RUN>` = your initials + a number, e.g. `PK3`. Use a new run tag if you repeat a case. Do not reuse `DRY1` or any `RC1` names.
- **Sequence:**
  - UAT-01 → UAT-04 run in that order with the same `<RUN>`.
  - UAT-07 must run before UAT-09 step 9.
  - All other cases are independent.
- **Do not edit, delete or submit to the seeded milestones** "Sprint 1 Architecture" and "Sprint 0 Proposal", or to milestones whose names start with `D2 ` or `RC1 `. They are our persistence evidence. Create your own `UAT <RUN> …` milestones instead.
- **Cleanup:** none needed. Leftover `UAT <RUN> …` data does not affect other cases.

## 4. Case summary

| ID | Category | Requirement / AC | Role(s) | New in Final? |
|----|----------|------------------|---------|---------------|
| UAT-01 | Normal domain journey | AC-04-01, AC-05-01, AC-05-09, AC-07-01, AC-07-02, AC-08-01 | SUP-A, STU-A1 | re-test |
| UAT-02 | Business rule / boundary | AC-04-02 (BR-03), AC-04-03 (BR-04) | SUP-A | re-test |
| UAT-03 | Forbidden role / ownership | AC-02-02, AC-02-04, AC-08-04 | SUP-B, STU-B1, STU-A1, SUP-A | re-test |
| UAT-04 | State / history / persistence | AC-05-02, AC-06-01, AC-06-07, AC-07-04, AC-05-10 (BR-20) | STU-A2, SUP-A, STU-A1 | re-test |
| UAT-05 | Business rule (cutoff) | AC-05-03 (BR-01), AC-07-05, AC-06-03 (BR-05) | STU-A1, SUP-A | re-test (wording changed by #61) |
| UAT-06 | Invalid input (boundary) | AC-05-04 (NFR-08) | SUP-A, STU-A1 | re-test |
| **UAT-07** | Account journey + rule rejection | AC-12-01, AC-09-01, AC-09-03, AC-09-04, AC-10-01, AC-10-02, AC-10-05 (FR-04…FR-08, BR-09…BR-11) | SUP-A, STU-NEW | **new** |
| **UAT-08** | History / state (revisions) | AC-14-01, AC-14-02, AC-14-05, AC-14-06 (FR-17, BR-18) | STU-A1, STU-A2, SUP-A, STU-B1 | **new** |
| **UAT-09** | Business rule (edit/delete lock) + membership lock | AC-15-01…AC-15-05, AC-13-01, AC-13-03 (FR-09, FR-13, FR-14, BR-08, BR-12) | SUP-A, STU-A1, STU-NEW | **new** |
| **UAT-10** | Reporting + ownership | AC-16-01, AC-16-03, AC-16-06, AC-17-01…AC-17-03 (FR-22, FR-23, BR-17) | SUP-A, SUP-B, STU-A1 | **new** |

The six agreed extra cases from Lab 6 (YW-EX-01…06, in your document
https://github.com/SANOP19/cpe334-p8-habit-tracker/blob/9f123d1/docs/labs/lab-06/coverage-review-pt.md §3)
may also be re-run. They are welcome but not required.

## 5. Cases

### UAT-01 — Supervisor creates a milestone and a student submits work (normal journey) · re-test

- **Inputs:**
  - Milestone name `UAT <RUN> Demo`; description `UAT milestone`; deadline = **3 days from today, 17:00**.
  - Leave **Grace period (hours, 0–72)** at `0`.
  - Submission title `UAT <RUN> Work`; link `https://github.com/example/uat-<RUN>`.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Open the URL, sign in as **SUP-A** | "Assigned Projects" page with a card "Course Project Management System" (Team: Team Alpha) |
| 2 | Click **View Project →** on that card | Project page with a milestone table and a "Create Milestone" form |
| 3 | Fill the form with the inputs, click **Create Milestone** | Message `Milestone "UAT <RUN> Demo" created successfully!`. The row shows your deadline (ICT) and status **Open** |
| 4 | Logout, sign in as **STU-A1** | Dashboard lists `UAT <RUN> Demo` with status **Open**. No percentage or score is shown anywhere |
| 5 | Click **View / Submit** on `UAT <RUN> Demo` | Page titled `UAT <RUN> Demo`, form "Submit Milestone Work" |
| 6 | Enter the title and link, click **Submit Work** | Saved without error. The heading becomes "Current Submission" and the button becomes "Update Submission (Overwrite)" |
| 7 | Reload the page (F5) | Title and link are still shown as entered |
| 8 | Go back to the dashboard | `UAT <RUN> Demo` shows status **Submitted** |

### UAT-02 — Milestone deadline and name rules (business rule / boundary) · re-test

- **Inputs:** name `UAT <RUN> Rule`; deadline A = **yesterday 09:00**; deadline B = 3 days from today 17:00.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **SUP-A**, open "Course Project Management System" | Project page with the Create Milestone form |
| 2 | Name `UAT <RUN> Rule`, deadline A, click **Create Milestone** | Red error `Milestone deadline must be in the future`; no `UAT <RUN> Rule` row |
| 3 | Reload the page | Still no `UAT <RUN> Rule` row |
| 4 | Same name, deadline B, click **Create Milestone** | Success message; one row `UAT <RUN> Rule`, status **Open** |
| 5 | Again name `UAT <RUN> Rule`, deadline B, click **Create Milestone** | Red error `A milestone with this name already exists in this project` |
| 6 | Reload the page | Exactly **one** row named `UAT <RUN> Rule` |

### UAT-03 — Users cannot see another team's data (forbidden role / ownership) · re-test

- **Setup:** two windows, W1 and W2.
- **Inputs:** milestone `UAT <RUN> Beta`, deadline 3 days from today 17:00; submission title `UAT <RUN> Beta Work`, link `https://github.com/example/beta-<RUN>`.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | W1: sign in as **SUP-B**. Open "Smart Campus Transit" with **View Project →** and create milestone `UAT <RUN> Beta` | Exactly one project card, "Smart Campus Transit" (Team Beta); no Team Alpha project. Milestone status **Open** |
| 2 | W1: Logout, sign in as **STU-B1**, open `UAT <RUN> Beta`, submit the title and link. **Copy the page URL** (`…/milestones/<id>`) | "Current Submission" shows the values |
| 3 | W2: sign in as **STU-A1** and paste the URL from step 2 | `Milestone not found` and a "Back to Dashboard" button only. The name, title and link are **not** shown |
| 4 | W2: open the dashboard | `UAT <RUN> Beta` is not listed |
| 5 | W2: Logout, sign in as **SUP-A**, open "Course Project Management System". **Copy the page URL** (`…/projects/<id>`) | Team Alpha project page |
| 6 | W1: Logout, sign in as **SUP-B** and paste the URL from step 5 | `Project not found`; no Team Alpha milestone is shown |
| 7 | W1: Logout, sign in as **STU-B1**, reopen the URL from step 2, then open the dashboard | Title still `UAT <RUN> Beta Work`; status **Submitted** |

### UAT-04 — Overwrite, feedback, frozen submission, persistence (state / history) · re-test

- **Preconditions:** UAT-01 done with the same `<RUN>`.
- **Inputs:** new title `UAT <RUN> Work v2`; feedback `UAT <RUN> feedback: approved`.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **STU-A2** (Bob), open `UAT <RUN> Demo` | Shows Alice's submission `UAT <RUN> Work` |
| 2 | Change the title to `UAT <RUN> Work v2`, click **Update Submission (Overwrite)** | Saved; title `UAT <RUN> Work v2`; status still **Submitted** |
| 3 | Logout, sign in as **SUP-A**, open the project, then open `UAT <RUN> Demo` with **Inspect / Feedback** | Supervisor sees `UAT <RUN> Work v2` and the link from UAT-01 |
| 4 | Enter the feedback, click **Record Feedback (Final)** | Feedback shown with "Recorded at" (ICT) and "Feedback on revision #2"; the form is gone |
| 5 | Back to the project page | `UAT <RUN> Demo` status **Completed** |
| 6 | Logout, sign in as **STU-A1**, open `UAT <RUN> Demo` | Feedback text shown; message "Submission is frozen because supervisor feedback has already been recorded."; fields disabled, no submit button |
| 7 | Logout and sign in again as **STU-A1**, open the dashboard | Still **Completed**; title still `UAT <RUN> Work v2` |

### UAT-05 — Submission cutoff and missed milestone (business rule) · re-test, wording updated

- **Preconditions:** the seeded milestone **"Sprint 0 Proposal"** (Team Alpha; deadline in the past; no submission).
- **Wording change since Lab 6 (#61):** the messages now say "submission cutoff" instead of "deadline", because a milestone can have a grace period (CR-01).

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **STU-A1**; on the dashboard find "Sprint 0 Proposal" | Status **Missed** |
| 2 | Open it | "The submission cutoff for this milestone has passed. Submissions are no longer accepted."; fields disabled; no submit button |
| 3 | Logout, sign in as **SUP-A**, open the project, then open "Sprint 0 Proposal" | "This milestone has passed its submission cutoff with no submission (Missed)."; no way to record feedback. Because no submission exists, **Edit milestone / Delete milestone** buttons are shown (F-15). **Do not press them** (see §3) |
| 4 | Back to the project page | "Sprint 0 Proposal" still **Missed** |

### UAT-06 — Submission rejects a blank title and a non-http(s) link (invalid input) · re-test

- **Inputs:** milestone `UAT <RUN> Input`, deadline 3 days from today 17:00; link A = `https://github.com/example/input-<RUN>`; link B = `ftp://example.com/input-<RUN>`.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **SUP-A**, open "Course Project Management System", create milestone `UAT <RUN> Input` | Created, status **Open** |
| 2 | Logout, sign in as **STU-A1**, open `UAT <RUN> Input`. Leave the title **empty**, use link A, click **Submit Work** | The browser blocks the form ("Please fill out this field") |
| 3 | Type **three spaces** as the title, link A, **Submit Work** | A red error message; the heading stays "Submit Milestone Work" |
| 4 | Title `UAT <RUN> Input`, link B, **Submit Work** | Rejected by the browser or a red error; nothing saved |
| 5 | Reload, then open the dashboard | No current submission; status still **Open** |
| 6 | Title `UAT <RUN> Input`, link A, **Submit Work** | Saved; status **Submitted** |

### UAT-07 — Supervisor creates a project, invites a student, the student activates and logs in (new)

- **Purpose:**
  - A supervisor can open a new Project with its own Team (F-12).
  - Only an invited university e-mail can become a Student (F-09, F-10).
  - A revoked or used link is rejected.
- **Setup:** two windows. W1 for SUP-A; W2 a **private** window for the invitee.
- **Inputs:**
  - Project `UAT <RUN> Proj`, new team `UAT <RUN> Team`.
  - Invitee name `UAT <RUN> Student`, e-mail `uat-<run>@student.university.ac.th`.
  - Second e-mail `uat-<run>-b@student.university.ac.th`.
  - Outside e-mail `uat-<run>@gmail.com`.
  - Password of your choice, at least 8 characters.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | W1: sign in as **SUP-A**. On "Assigned Projects" fill **New project**: Project name `UAT <RUN> Proj`, New team name `UAT <RUN> Team`; click **Create project** | A new card `UAT <RUN> Proj` (Team: `UAT <RUN> Team`) appears next to "Course Project Management System" |
| 2 | W1: top bar **Invitations**. Team = `UAT <RUN> Team`, Student name `UAT <RUN> Student`, University email = the **outside** gmail address; click **Create invitation** | Red error `Email must be under @student.university.ac.th`; no new row |
| 3 | Same form with e-mail `uat-<run>@student.university.ac.th`, click **Create invitation** | Green box "Invitation created for … — expires …" with an activation link "shown only once"; a row with status **PENDING**. **Copy the link** |
| 4 | W1: create a second invitation for `uat-<run>-b@…`, copy its link, then click **Revoke** on that row and confirm | That row's status becomes **REVOKED** |
| 5 | W2: open the **revoked** link from step 4, enter a password twice, click **Activate account** | Red error "This activation link is invalid or has expired"; no account is created |
| 6 | W2: open the link from step 3. Enter a password in **Password (at least 8 characters)** and **Confirm password**, click **Activate account** | "Account activated for `uat-<run>@…` — you can now log in." |
| 7 | W2: open the same link from step 3 again and try to activate | Red error "This activation link is invalid or has expired" (a link works once) |
| 8 | W2: log in as `uat-<run>@student.university.ac.th` with your password | Student dashboard for `UAT <RUN> Proj`; no Team Alpha milestone is listed |
| 9 | W1: reload **Invitations** | The step-3 row shows **ACCEPTED**; the step-4 row shows **REVOKED** |

### UAT-08 — Every save creates a numbered revision; feedback is bound to the current revision (new)

- **Purpose:** submission history is immutable and numbered, and visible to the team and the assigned supervisor only (F-14).
- **Inputs:** milestone `UAT <RUN> Rev`, deadline 3 days from today 17:00; titles `Rev one`, `Rev two`, `Rev three`; link `https://github.com/example/rev-<RUN>`.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **SUP-A**, create milestone `UAT <RUN> Rev` in "Course Project Management System" | Status **Open** |
| 2 | Logout, sign in as **STU-A1**, open `UAT <RUN> Rev`, submit title `Rev one` with the link | Saved. Section **Revision history** lists `#1 Rev one` marked **Current** |
| 3 | Overwrite with title `Rev two` | History shows `#2 Rev two` (**Current**) above `#1 Rev one`; #1 is unchanged |
| 4 | Logout, sign in as **STU-A2** (Bob), open it, overwrite with title `Rev three` | History shows #3 (**Current**, "Saved by Bob Smith …"), #2 and #1 ("Saved by Alice Wong …") |
| 5 | Logout, sign in as **SUP-A**, open `UAT <RUN> Rev` with **Inspect / Feedback** | The same three revisions, #3 marked **Current** |
| 6 | Record feedback `UAT <RUN> rev feedback` | Feedback shows "Feedback on revision #3"; status **Completed** |
| 7 | Logout, sign in as **STU-A1**, open it | The submission is frozen; still exactly 3 revisions |
| 8 | Logout, sign in as **STU-B1** (Team Beta) and open the URL of this milestone | `Milestone not found`; no revision is shown |

### UAT-09 — Supervisor edits/deletes a milestone until the team submits; membership lock (new)

- **Purpose:**
  - A milestone can be edited or deleted only while the team has not submitted (F-15, BR-08).
  - A member can be removed only before the team's first submission (F-13, BR-12).
- **Preconditions:** for step 9, UAT-07 done with the same `<RUN>`.
- **Inputs:** milestones `UAT <RUN> Edit` and `UAT <RUN> Temp`, both with deadline 3 days from today 17:00.

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **SUP-A**, open "Course Project Management System", create `UAT <RUN> Edit` and `UAT <RUN> Temp` | Both **Open** |
| 2 | Open `UAT <RUN> Edit` (**Inspect / Feedback**), click **Edit milestone** | The form shows the current name, description, deadline and grace period `0` |
| 3 | Change Name to `UAT <RUN> Edited` and Grace period to `24`, click **Save changes** | "Milestone updated."; the title becomes `UAT <RUN> Edited`; a line "Submission cutoff (+24h): …" appears, 24 h after the deadline |
| 4 | Reload the page | The new name and the cutoff line are still shown |
| 5 | **Edit milestone** → Deadline = **yesterday 09:00** → **Save changes** | Red error `Milestone deadline must be in the future`; after reload the old deadline is unchanged |
| 6 | **Edit milestone** → Name = `UAT <RUN> Temp` → **Save changes** | Red error `A milestone with this name already exists in this project` |
| 7 | Back to the project, open `UAT <RUN> Temp`, click **Delete milestone** and confirm | Returns to the project page; `UAT <RUN> Temp` is no longer in the table (also after reload) |
| 8 | Logout, sign in as **STU-A1**, submit any title and link on `UAT <RUN> Edited`. Logout, sign in as **SUP-A** and open it | "Locked — the team has submitted, so this milestone can no longer be edited or deleted."; **no** Edit/Delete buttons |
| 9 | SUP-A: top bar **Teams** | **Team Alpha** is marked **Locked** and its members show "Locked — the team has submitted" instead of **Remove**. **`UAT <RUN> Team`** (UAT-07) shows `UAT <RUN> Student` with a **Remove** button |
| 10 | Click **Remove** for `UAT <RUN> Student` and confirm | The member disappears from `UAT <RUN> Team` |
| 11 | Log in as `uat-<run>@student.university.ac.th` (UAT-07 password) | The student can log in; the dashboard says "You are not a member of any team yet." and `UAT <RUN> Proj` is not shown |

### UAT-10 — Progress board and summary show only the supervisor's own projects (new)

- **Purpose:**
  - The cross-project board filters correctly (F-16).
  - The summary counts match the board (F-17).
  - Another supervisor's data never appears (BR-17).

| # | Action | Expected result |
|---|--------|-----------------|
| 1 | Sign in as **SUP-A**, top bar **Board** | "Progress Board" with a **Summary** card: five tiles (Open, Submitted, Awaiting Feedback, Completed, Missed) and a list "Missed milestones (n)" |
| 2 | With all filters on **All**, count the rows in the table | The number of rows equals the **sum** of the five tiles |
| 3 | Set the Status filter to **Missed** | The number of rows equals the **Missed** tile. Every row is Missed, and "Sprint 0 Proposal" is included |
| 4 | Set Status back to All, Project = `UAT <RUN> Proj` (from UAT-07) or "Course Project Management System" | Only that project's milestones are listed |
| 5 | In the Summary, click "Sprint 0 Proposal" in **Missed milestones** | Opens that milestone's detail page |
| 6 | Logout, sign in as **SUP-B**, open **Board** | Only "Smart Campus Transit" rows. The tiles and Missed list contain **no** Team Alpha milestone (e.g. no "Sprint 0 Proposal") |
| 7 | Logout, sign in as **STU-A1** and type `/board` after the URL | No Board link in the top bar; the URL redirects to the student dashboard (the API also refuses: see our automated TEST-R-02) |

## 6. Product Team checks (not the independent UAT)

- **Automated suite** on `sprint-03` @ `0714a76`: Vitest 176/176 (3 runs) and Playwright 12/12. The browser journeys include invite → activate → login (TEST-E2E-03) and milestone edit/delete/locked (TEST-E2E-04).
- **Post-deploy production check** on `s87d9c6b4-00014-xbv`: 9/9 PASS. It covers persistence of D2 data, the F-15 edit → lock journey, delete, summary = board, Sprint 3 forbidden access and JSON errors.
- The UI wording in UAT-01…10 was taken from the client source at `152ffb5`. If a message differs **only in wording** but has the same meaning, record PASS with a note.

## 7. How to record results and report a finding

For every case fill one row in the results table below (or your own document) with the **tester name,
date/time (ICT), revision, result per case (PASS / FAIL / BLOCKED) and the failing step**.

For a FAIL, open a GitHub Issue in our repository titled `[UAT-0n] …` with:
- tested revision, case ID and step;
- preconditions, steps, expected and actual result;
- severity (Critical / Major / Minor) with the user impact;
- a screenshot.

Then tell us in the team chat. We notify you in writing **before** any redeploy and give you the new
revision for the re-test.

**Results received (2026-12-09 23:22 ICT).** Independent re-test by **Team YaWan** (tester **Nara Kosiyaporn**).
Recorded in [their comment on PR #97](https://github.com/FramePongrit/Course-Project-Management-System/pull/97#issuecomment-7558006125).

- **Decision:** **Accepted**, 10/10 PASS, no defect, on `v3.0.0-rc1` / `s87d9c6b4-00014-xbv`. Signed off 2026-12-09 23:15 ICT.
- **Evidence data:** untouched.
- **Method, as stated by the tester** ([follow-up comment](https://github.com/FramePongrit/Course-Project-Management-System/pull/97#issuecomment-7558219716)):
  - a headless Playwright script (Chromium, `Asia/Bangkok`), written and run with an AI assistant (Antigravity);
  - it follows every step of UAT-01…10 through the real UI on the deployed revision;
  - all step results and the 13 screenshots were verified by the tester.
- **Copies for the report:** the 13 screenshots are kept by the Product Team outside the repository.
- **Final release `v3.0.0`:** the partner agreed that this acceptance stands if no application code changes after `v3.0.0-rc1`. If the application code does change, they will re-test the affected cases.

| Case | Tester | Date/time (ICT) | Revision | Result | Failing step / notes |
|------|--------|-----------------|----------|--------|----------------------|
| UAT-01 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:10 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 8 steps; `UAT NK4 Demo` created Open, submitted, persisted after reload, no %/score, Submitted |
| UAT-02 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:10 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 6 steps; past deadline and duplicate name rejected; exactly one `UAT NK4 Rule` |
| UAT-03 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:10 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 7 steps; STU-A1 gets `Milestone not found`, SUP-B gets `Project not found`; Beta data intact |
| UAT-04 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:15 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 7 steps; overwrite to v2, "Feedback on revision #2", Completed, frozen and persisted |
| UAT-05 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:13 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 4 steps; "submission cutoff" wording for STU-A1 and SUP-A; Edit/Delete visible, not pressed |
| UAT-06 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:11 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 6 steps; empty title, three spaces and `ftp://` rejected; valid link saved |
| UAT-07 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:15 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 9 steps; gmail rejected, revoked and reused links rejected, activation + login; ACCEPTED/REVOKED |
| UAT-08 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:11 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 8 steps; revisions #1…#3 (Alice, Bob), "Feedback on revision #3", frozen, Team Beta 404 |
| UAT-09 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:15 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 11 steps; edit +24 h cutoff persisted, invalid edits rejected, delete, Locked after submit, member removed |
| UAT-10 | Nara Kosiyaporn (YaWan) | 2026-12-09 23:14 | `s87d9c6b4-00014-xbv` | **PASS** | Run `NK4`: all 7 steps; tiles = rows (42 total, 12 Missed incl. "Sprint 0 Proposal"), filters, SUP-B isolated, student redirected |

## 8. Findings received and their status

| Issue | Case | Found by | Severity | Disposition | Fix PR | Deployed in | Re-test |
|-------|------|----------|----------|-------------|--------|-------------|---------|
| — | — | — | — | No finding: 10/10 PASS on `v3.0.0-rc1` | — | — | — |

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-12-09 | Frame (with AI assistance), for review by Supanut (#88) | Final UAT handoff: release `v3.0.0-rc1` / `s87d9c6b4-00014-xbv`; UAT-01…06 re-test (UAT-05 wording per #61); new UAT-07…10 for Sprint 2/3; results table. |
| 0.2 | 2026-12-10 | Frame (with AI assistance) (#87) | §7 filled with the partner's results (10/10 PASS, Accepted), method and sign-off; §8 no findings. |
