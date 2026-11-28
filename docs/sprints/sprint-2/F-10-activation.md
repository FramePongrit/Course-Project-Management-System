# F-10 — Student Activation
**Sprint 2** · Realizes FR-06, BR-09, BR-11, BR-12, BR-14, BR-15, NFR-03 · Depends on: F-09 ·
Issue [#64](https://github.com/FramePongrit/Course-Project-Management-System/issues/64) · Owner: Frame

## 1. Feature SDS

### Behavior & workflow
The invitee opens the activation link `/activate?token=…`, chooses a password and submits. The server finds
the Invitation by the token's SHA-256 hash. If it is pending and not expired, **in one transaction** it marks
the Invitation `ACCEPTED` (conditional update — only one concurrent request can win), creates the Student
account (or upgrades a pre-created `INVITED` account) with a bcrypt password hash and status `ACTIVE`, and
creates the **Membership** in the Invitation's Team. The user then logs in normally (F-01) and sees the Team's
Project. No session is created by activation itself.

### Business rules / validation
- **BR-09** token unknown, already ACCEPTED, REVOKED, or `now ≥ expiresAt` → 422 `INVITATION_INVALID` (one code
  for every case — no disclosure of which). Single use is enforced by
  `UPDATE … SET status='ACCEPTED' WHERE id=? AND status='PENDING'` affecting exactly one row.
- **BR-11 / BR-14** never a duplicate account: if a User with the email has a Membership → 409 `ALREADY_IN_TEAM`;
  an ACTIVE account → 409 `ACCOUNT_EXISTS`; an INVITED account is upgraded in place (same id).
- **BR-12** if the Team has a Submission by now → 409 `MEMBERSHIP_LOCKED`; the Invitation stays PENDING (transaction rolled back).
- **BR-15 / NFR-03** password 8–128 characters → else 422 `VALIDATION`; stored only as a bcrypt hash (cost 10).
  Before activation an INVITED account cannot log in (existing AC-01-07 still holds).
- Role is always `STUDENT`; name/email come from the Invitation, never from the request body.
- On any error nothing is persisted.

### Permissions
Public endpoint (the token is the credential). A logged-in caller is treated the same as anonymous.

## 2. UI / API / data spec

### API
| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| POST | `/api/activate` | `{ token, password }` | `200 { user: { id, email, name, role: "STUDENT" }, teamId }` | 422 `VALIDATION` / `INVITATION_INVALID`; 409 `ALREADY_IN_TEAM` / `ACCOUNT_EXISTS` / `MEMBERSHIP_LOCKED` |

### UI
Public page **/activate** (reads `token` from the query string): password + confirm password (client checks
match and length for UX only); on success "Account activated — you can now log in" with a link to /login; on
error the API message. Missing token → "This activation link is invalid."

### Data
Uses `Invitation` (M2), `User`, `Membership` (unchanged; `Membership.userId` unique enforces one Team per Student).

## 3. Acceptance Criteria

| AC | Given / When | Then |
|----|--------------|------|
| **AC-10-01** | valid pending token + password `Passw0rd!` | 200; User ACTIVE STUDENT with bcrypt hash; Membership in the Team; Invitation ACCEPTED with `acceptedAt` |
| **AC-10-02** | after AC-10-01 the user logs in and calls `/api/me` and `/api/projects` | 200; `teamId` = the Team; the Team's Project is listed |
| **AC-10-03** | the same token is used again | 422 `INVITATION_INVALID`; no second account/Membership |
| **AC-10-04** | revoked or replaced token; unknown token | 422 `INVITATION_INVALID` |
| **AC-10-05** | expiry boundary: activate at `expiresAt − 1 ms` vs. at `expiresAt` | 200 vs. 422 `INVITATION_INVALID` |
| **AC-10-06** | password of 7 characters / missing token | 422 `VALIDATION`; Invitation still PENDING; no User created |
| **AC-10-07** | two concurrent activations with the same token | exactly one 200; the other 422; exactly one User and one Membership |
| **AC-10-08** | a pre-created INVITED account (no password) is invited and activates | same user id becomes ACTIVE with a password; can log in (before activation login → 401) |
| **AC-10-09** | the Team receives its first Submission after the Invitation was created, then the invitee activates (BR-12) | 409 `MEMBERSHIP_LOCKED`; no User/Membership created; the Invitation stays PENDING |

## 4. Software Test Specification

| Test | AC | Level | Precondition / input | Action | Expected |
|------|----|-------|----------------------|--------|----------|
| TEST-10-01 | AC-10-01 | API/DB | invitation via F-09 API | POST activate | 200; DB user ACTIVE, hash ≠ password and `bcrypt.compare` true; Membership; Invitation ACCEPTED |
| TEST-10-02 | AC-10-02 | API | after TEST-10-01 | login → GET /me, GET /projects | `teamId` matches; project listed |
| TEST-10-03 | AC-10-03 | API/DB | accepted token | POST again | 422; user count for email = 1 |
| TEST-10-04 | AC-10-04 | API | revoked token; random token | POST | 422 both |
| TEST-10-05 | AC-10-05 | API | invitation at T (FixedClock); clock T+48h−1ms / second invitation at T+48h | POST | 200 / 422 |
| TEST-10-06 | AC-10-06 | API/DB | pending token | POST short password; POST no token | 422 `VALIDATION`; invitation PENDING; no user |
| TEST-10-07 | AC-10-07 | API/DB | pending token | `Promise.all` two POSTs | statuses sorted [200, 422]; 1 user, 1 membership |
| TEST-10-08 | AC-10-08 | API/DB | INVITED user created in test (no hash) | login (401) → invite → activate → login | 401, then 200 with same user id |
| TEST-10-09 | AC-10-09 | API/DB | invitation to a new Team; a Submission for that Team created afterwards | POST activate | 409 `MEMBERSHIP_LOCKED`; no user; invitation PENDING |
| TEST-E2E-03 | AC-12-01, AC-09-01, AC-10-01/02 | E2E | Supervisor | create Project+Team → invite → open link → set password → log in | the new student sees the new Project |

## 5. Definition of Done
Sprint 2 DoD + : RED tests for single use, expiry boundary and concurrency before implementation; bcrypt
asserted; no plaintext password/token in DB or logs; activation page reachable without login.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial contract (before implementation). |
| 0.2 | 2026-11-29 | team | **Amended after teammate review of PR #68 (note 2):** AC-10-09 / TEST-10-09 cover the BR-12 lock at activation time (rule and error code were already specified). |
