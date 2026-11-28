# F-09 — Supervisor Invitation
**Sprint 2** · Realizes FR-04, FR-05, BR-09, BR-10, BR-11, BR-12, BR-17 · Depends on: F-11 (a Team to invite into) ·
Issue [#64](https://github.com/FramePongrit/Course-Project-Management-System/issues/64) · Owner: Frame

## 1. Feature SDS

### Behavior & workflow
There is no public registration. A Supervisor invites a person to **one of their own Teams** by university
email and display name. The server creates an `Invitation` with a random single-use token, stores only the
token's SHA-256 hash, and returns the **activation link once** in the create response (no email is sent; the
Supervisor copies the link — system-sds §3.1 "copyable activation links"). The Supervisor lists the Invitations
of their Teams and can **revoke** a pending one (FR-05). The invitee uses the link in F-10.

```
Supervisor ─POST /invitations─► validate ─► team owned? ─► domain (BR-10) ─► already in a team / account? (BR-11)
          ─► team locked? (BR-12) ─► revoke previous PENDING for this email (BR-09) ─► create PENDING, expires now+48h
          ◄── 201 { invitation, activationPath: "/activate?token=<token>" }   (token shown only here)
```

### Business rules / validation
- **BR-09** single-use; `expiresAt = createdAt + 48 h` (server clock, injectable); a new Invitation for the same
  email **revokes** any earlier PENDING one (its token stops working). Status shown to clients:
  `PENDING` (stored PENDING and `now < expiresAt`), `EXPIRED` (stored PENDING and `now ≥ expiresAt`), `ACCEPTED`, `REVOKED`.
- **BR-10** the email (trimmed, lower-cased) must end with `@<UNIVERSITY_EMAIL_DOMAIN>` (env, default
  `student.university.ac.th`; exact domain, not a sub-string) → else 422 `EMAIL_DOMAIN`.
- **BR-11** if a User with that email already has a Membership → 409 `ALREADY_IN_TEAM`; if a User with that email
  is **ACTIVE** (or is a Supervisor) → 409 `ACCOUNT_EXISTS` (never a duplicate account, BR-14). A pre-created
  `INVITED` user without a Membership may be invited (F-10 upgrades that account).
- **BR-12** a Team that already has a Submission is locked: inviting into it → 409 `MEMBERSHIP_LOCKED`.
- Validation (NFR-08): `email` valid email ≤ 254; `name` trimmed 1–100; `teamId` non-empty string → else 422 `VALIDATION`.
- Revoke: only a `PENDING` (not expired) Invitation → `REVOKED` + `revokedAt`; otherwise 409 `INVITATION_NOT_PENDING`.
- The plaintext token is never stored, logged or returned by any read endpoint (NFR-03 spirit).

### Permissions
Create / list / revoke: Supervisor of the Invitation's Team. Student → 403; other Supervisor → 404 (Team or
Invitation "not found"); anonymous → 401.

## 2. UI / API / data spec

### API
| Method | Path | Body / query | Success | Errors |
|--------|------|--------------|---------|--------|
| POST | `/api/invitations` | `{ email, name, teamId }` | `201 { invitation: { id, email, name, teamId, teamName, status, expiresAt, createdAt }, activationPath }` | 401; 403; 404 team; 422 `VALIDATION` / `EMAIL_DOMAIN`; 409 `ALREADY_IN_TEAM` / `ACCOUNT_EXISTS` / `MEMBERSHIP_LOCKED` |
| GET | `/api/invitations[?teamId=]` | — | `200 { invitations: [...] }` newest first, own Teams only (no token) | 401; 403; 404 (teamId not own) |
| DELETE | `/api/invitations/:id` | — | `200 { invitation }` with `status: "REVOKED"` | 401; 403; 404; 409 `INVITATION_NOT_PENDING` |

### UI
Supervisor **Teams** page (F-11): per Team an "Invite student" form (name, email) → on success shows the
activation link with a **Copy** button and the expiry time (ICT); a table of the Team's Invitations (email,
name, status badge, expires) with **Revoke** on pending rows. Errors shown inline from the API message.

### Data
`Invitation` (M2): see [index](README.md#migration-m2-additive--no-sprint-1-table-is-restructured).

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-09-01** | Supervisor invites `new@student.university.ac.th` to an own unlocked Team | 201; status PENDING; `expiresAt = now + 48 h`; `activationPath` contains a token; DB stores only its hash |
| **AC-09-02** | email `x@gmail.com` or `x@student.university.ac.th.evil.com` | 422 `EMAIL_DOMAIN`; nothing persisted |
| **AC-09-03** | email of a student who already has a Membership (Alice) | 409 `ALREADY_IN_TEAM` |
| **AC-09-04** | email of an ACTIVE account without a Team, or of a Supervisor | 409 `ACCOUNT_EXISTS` |
| **AC-09-05** | the Team already has a Submission | 409 `MEMBERSHIP_LOCKED` |
| **AC-09-06** | the same email is invited again | 201; the earlier Invitation is REVOKED and its token no longer activates (F-10) |
| **AC-09-06b** | the earlier invitation for that email had already expired when the same email is invited again | the old one is still listed `EXPIRED` (not revoked); the new one is PENDING |
| **AC-09-07** | Supervisor revokes a pending Invitation; revokes it again | 200 `REVOKED`; then 409 `INVITATION_NOT_PENDING` |
| **AC-09-08** | the list after 48 h for an unused Invitation | status `EXPIRED`; revoke → 409 `INVITATION_NOT_PENDING` |
| **AC-09-09** | Student creates/lists/revokes; other Supervisor invites to / revokes for this Team; anonymous | 403; 404; 401 |
| **AC-09-10** | invalid body (missing name, bad email) | 422 `VALIDATION`; nothing persisted |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-09-01 | AC-09-01 | API/DB | own new Team (via F-11 API or Prisma), clock T | POST | 201, PENDING, expiresAt = T+48h; DB `tokenHash = sha256(token)`, token not in DB |
| TEST-09-02 | AC-09-02 | API + Unit | — | POST gmail / look-alike domain; unit `isUniversityEmail` | 422 `EMAIL_DOMAIN`; count unchanged; unit true/false cases incl. upper-case |
| TEST-09-03 | AC-09-03 | API | Alice (member of Team Alpha) | POST Alice's email | 409 `ALREADY_IN_TEAM` |
| TEST-09-04 | AC-09-04 | API | ACTIVE user without team (created in test); supervisor email | POST | 409 `ACCOUNT_EXISTS` both |
| TEST-09-05 | AC-09-05 | API | Team Alpha (has Submissions) | POST new email to Team Alpha | 409 `MEMBERSHIP_LOCKED` |
| TEST-09-06 | AC-09-06 | API/DB | invitation #1 for email E | POST E again; activate with token #1 | 201; #1 REVOKED; 422 `INVITATION_INVALID` |
| TEST-09-06b | AC-09-06b | API/DB | invitation #1 at T; clock T+48h | POST same email; GET list | #1 `EXPIRED`, `revokedAt` null; #2 PENDING |
| TEST-09-07 | AC-09-07 | API/DB | pending invitation | DELETE twice | 200 REVOKED; 409 |
| TEST-09-08 | AC-09-08 | API | invitation created at T; clock T+48h | GET list; DELETE | `EXPIRED`; 409 |
| TEST-09-09 | AC-09-09 | API | Alice, Dr. Ann, no cookie | POST/GET/DELETE | 403; 404; 401 |
| TEST-09-10 | AC-09-10 | API | — | POST `{}` / bad email | 422 `VALIDATION`; nothing persisted |

## 5. Definition of Done
Sprint 2 DoD + : RED tests for BR-09/10/11 before implementation; token hashing asserted on the DB row;
expiry boundary uses the injectable clock; UI copy-link flow demonstrated; README/env updated with
`UNIVERSITY_EMAIL_DOMAIN` (already in `.env.example`).

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). Adds `name`, `revokedAt` to Invitation; EXPIRED is derived. Decision D-11: an ACTIVE account cannot be re-invited (removed students re-join through a Supervisor-side fix in Sprint 3 if needed — disclosed limitation). |
| 0.2 | 2026-11-29 | Frame (with AI assistance) | **Implementation clarifications (#64, before review of the code PR):** (1) the invitation UI is a Supervisor page **/invitations** (header link "Invitations"), as system-sds §3.1 lists it, instead of a section of the Teams page; the Teams page (F-11) may link to it. Team choices come from the Supervisor's Projects until GET /api/teams (F-11) exists. (2) Check order on create: VALIDATION → own Team (404) → BR-11 account checks (409) → BR-10 domain (422) → BR-12 lock (409), so that AC-09-04's Supervisor email (outside the student domain) yields `ACCOUNT_EXISTS`. |
| 0.3 | 2026-11-29 | team | **Amended after teammate review of PR #70:** re-inviting revokes only *unexpired* pending invitations, so an expired one stays EXPIRED in the audit log (AC-09-06b / TEST-09-06b, reproduced RED first). |
