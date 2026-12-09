# Security hygiene check (NFR-03, F-R §1) — Final delivery

- **Issue:** #87 · **Contract:** `docs/sprints/sprint-3/F-R-hardening.md` (Security hygiene row, NFR-03)
- **Checked commit:** `sprint-03` @ `fb9e300`. The application code is identical to `v3.0.0-rc1` (`152ffb5`); later PRs changed only `scripts/`, `tests/` and `docs/`.
- **Date (ICT):** 2026-12-10 · **Checked by:** Frame (with AI assistance)

## 1. Results

| Check | Method | Result |
|-------|--------|--------|
| Passwords hashed with bcrypt, cost ≥ 10 | `grep bcrypt.hash` in `src/`, `prisma/` | ✅ `src/routes/activate.ts:35` `bcrypt.hash(password, 10)`; `prisma/seed.ts:52` `bcrypt.hash(demoPassword, 10)`; verified by TEST-01-09 / TEST-10-01 (`bcrypt.compare`) |
| Invitation token never stored in plain text | code + schema | ✅ only `Invitation.tokenHash` (SHA-256, `src/services/invitations.ts:35`) is stored; the plain token is returned once in the create response (F-09) |
| No passwords or tokens in logs | `grep console.* (password\|token)` in `src/` | ✅ none |
| Session cookie flags | `src/routes/auth.ts` | ✅ `httpOnly: true`, `sameSite: "lax"`, `secure` from `COOKIE_SECURE` (true on Cloud Run) |
| No secrets committed | `git ls-files` for `.env`, keys, credentials | ✅ none tracked; `.env` is gitignored, and `.env.example` holds placeholders only |
| Secrets at runtime | deployment config | ✅ `DATABASE_URL`, `JWT_SECRET`, `DEMO_USER_PASSWORD` come from GCP Secret Manager (`docs/labs/lab-05/deployment.md`) |
| Error responses leak nothing | TEST-R-03a…c (`tests/api/failure-handling.test.ts`) | ✅ uniform JSON, no stack traces, no internal messages |
| Dependency advisories | `npm audit --omit=dev` (production dependencies) | ⚠️ 7 advisories (6 high, 1 moderate), see §2. Recorded as technical debt **TD-05** |

## 2. `npm audit --omit=dev` (2026-12-10)

| Package (path) | Advisory | Used in our code path? | Fix |
|----------------|----------|------------------------|-----|
| `zod` (direct) | GHSA-mrhx-c7xc-m3w5: memory exhaustion while validating oversized constrained **collections** | **No.** None of our schemas use `z.array`/`z.record`/`z.set`. `express.json()` limits bodies to its 100 kB default | `zod` 4.x (semver-major) |
| `react-router` / `react-router-dom` (direct) | GHSA-wrjc-x8rr-h8h6: open redirect via a backslash in `<Link>` / `useNavigate` targets | **No.** Every `to=` / `<Navigate>` target is a constant path or `/…/${id}`, where the id is a server-generated cuid; no user-supplied redirect target | `react-router-dom` 7.x (semver-major) |
| `prisma` → `@prisma/config` → `deepmerge-ts`, `effect` | GHSA-ggr8-5vv4-36mx (stack exhaustion merging recursive objects), GHSA-7589-6fvf-x4pw (ReDoS in `Schema.TemplateLiteral`) | **No.** Prisma CLI/config code; it runs only in the migrate job with our own fixed config, never on a request path | `npm audit fix` (minor Prisma update) |

`npm audit` including dev dependencies additionally reports `vitest`/`tinypool` (2 critical). These are test-only tools that never run in the deployed image and are not exposed to a network.

**Decision (TD-05):** dependency upgrades are deferred until after the Final delivery.
- **Why:**
  - Two of the fixes are semver-major upgrades.
  - All of them change the deployed image, which would invalidate the independent UAT acceptance of `v3.0.0-rc1` three days before submission.
  - None of the advisories is reachable through the current code paths.
- **Next action:**
  - Upgrade `prisma` (`npm audit fix`), then `zod` 4 and `react-router-dom` 7.
  - Run the full unit/API/E2E suite, then the partner re-test.
