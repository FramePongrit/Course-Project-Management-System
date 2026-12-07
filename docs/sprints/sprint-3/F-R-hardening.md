# F-R — Hardening Responsibility
**Sprint 3** · Realizes NFR-01…NFR-10 (system responsibility, not a user feature) · Depends on: all features ·
Status at D2: **Planned** (parts run continuously in CI) · Owners: both · target 10 Dec

## 1. Scope
Make the complete product dependable for the final release: consistent failure handling, usable states,
an authorization review of **every** route, a full regression suite, performance at demo scale, and
documentation that lets a grader reproduce the system.

| Area | Work | NFR |
|------|------|-----|
| Authorization review | table of every route × role/ownership (anonymous, own Student, other Student, assigned Supervisor, other Supervisor) with a test per cell | NFR-01, NFR-02 |
| Failure handling | uniform JSON error shape for every error incl. malformed JSON, unknown route, DB unavailable (503 on `/api/ready`); no stack traces in responses | NFR-08 |
| Usability | every page has loading / empty / error states; ICT labels; keyboard-reachable forms; no horizontal scroll at 375 px | — |
| Regression | unit + API + E2E suites green on the release commit; E2E journeys 01–03 | NFR-07 |
| Performance | p95 of read endpoints < 300 ms on seeded data (measured script, 100 requests each) | NFR-05 |
| Security hygiene | secrets only from env/Secret Manager; bcrypt cost ≥ 10; invitation tokens hashed; dependency audit | NFR-03 |
| Persistence | restart + redeploy check on GCP after the final deploy | NFR-04 |
| Docs | README, deployment.md, env table, seed/test accounts procedure current | NFR-06 |

## 2. Acceptance Criteria
| AC | Then |
|----|------|
| **AC-R-01** | every protected route returns 401 without a session (one automated test iterating the route table) |
| **AC-R-02** | every write route has a passing wrong-role (403) and wrong-owner (404) test |
| **AC-R-03** | malformed JSON → 422 JSON; unknown `/api/*` → 404 JSON; no HTML or stack trace |
| **AC-R-04** | each page shows loading, empty and error states (manual checklist with screenshots) |
| **AC-R-05** | measured p95 < 300 ms for GET progress, board, revisions on seeded data |
| **AC-R-06** | full unit/API/E2E suite green on the final release commit, counts recorded, 0 skipped without reason |
| **AC-R-07** | after the final deploy, data saved before a restart/redeploy is retrieved unchanged |

## 3. Software Test Specification
| Test | AC | Level | Expected |
|------|----|-------|----------|
| TEST-R-INV | AC-R-01, AC-R-02 | API (route inventory) | the authorization table lists every API route registered in Express; a new route without a row fails the test |
| TEST-R-01 | AC-R-01 | API (table-driven) | 401 for each route |
| TEST-R-02 | AC-R-02 | API | 403/404 per write route |
| TEST-R-02b | AC-R-02 | API | list endpoints (projects, teams, board, summary, invitations) never include another owner's records |
| TEST-R-02c | AC-R-02 | API/DB | after all forbidden writes, the target records are unchanged |
| TEST-R-03 | AC-R-03 | API | JSON error bodies (existing `uat-minor`, `health` tests extended) |
| TEST-R-04 | AC-R-04 | Manual + E2E screenshots | checklist signed with commit id |
| TEST-R-05 | AC-R-05 | script `scripts/perf.ts` | p95 table recorded |
| TEST-R-06 | AC-R-06 | CI | counts recorded |
| TEST-R-07 | AC-R-07 | GCP manual | before/after evidence |

## 4. Definition of Done
All AC-R evidence in the final report; any accepted debt listed with a reason.

---
### Revision history
| Version | Date (ICT) | Author | Change |
|---------|-----------|--------|--------|
| 0.1 | 2026-11-29 | Frame (with AI assistance), reviewed by Supanut | Initial responsibility contract (planned for Sprint 3). |
| 0.2 | 2026-12-07 | Frame (with AI assistance) (#82) | AC-R-01/02 implemented in `tests/api/route-authz.test.ts`: TEST-R-INV (route inventory), TEST-R-01, TEST-R-02 (5 personas × 23 protected routes; allowed reads also asserted 200), TEST-R-02b (list scoping), TEST-R-02c (no side effects). Public by design: login, logout, activate, `/api/health`, `/api/ready`. These are regression tests: existing code already passed, and a mutation check (role guard removed from DELETE milestone) made TEST-R-02/02c fail. |
