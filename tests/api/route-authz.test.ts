import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import type { Express } from "express";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-R1 Route-table authorization (#82) — AC-R-01 / AC-R-02 (NFR-01, NFR-02), and the D2 gap AC-02-02…05
 * (traceability §5). Contract: docs/sprints/sprint-3/F-R-hardening.md (TEST-R-01, TEST-R-02).
 *
 * One table lists every API route registered in the Express app with the expected status per persona:
 *   anon      no session
 *   stuOwn    Student member of Team A (owner of Project A / Milestone A)
 *   stuOther  Student member of Team B
 *   supOwn    Supervisor assigned to Team A
 *   supOther  Supervisor assigned to Team B
 * TEST-R-INV fails when a route is added without a row here, so "every route" stays true.
 * All data is created by this file (isolated from other suites running in parallel).
 */

type Persona = "anon" | "stuOwn" | "stuOther" | "supOwn" | "supOther";
type Method = "get" | "post" | "put" | "patch" | "delete";

interface Ids {
  projectA: string;
  teamA: string;
  milestoneA: string;
  invitationA: string;
  membershipA: string;
}

interface RouteRow {
  method: Method;
  /** Express route template, exactly as registered (used by the inventory check). */
  template: string;
  /** Concrete path for this fixture. */
  path: (ids: Ids) => string;
  /** Valid request body, so a 403/404 is never masked by a 422. */
  body?: (ids: Ids) => object;
  /** Expected status per persona; omitted persona = not exercised here (e.g. destructive success cells). */
  expect: Partial<Record<Persona, number>>;
  /** Acceptance criteria this row evidences. */
  ac: string;
}

const T0 = "2026-12-01T00:00:00.000Z";
const FUTURE = "2026-12-20T00:00:00.000Z";

/**
 * Routes that are public by design (no session): login, logout, invitation activation (the token is the
 * credential), and the liveness/readiness probes used by Cloud Run (no domain data).
 */
const PUBLIC_ROUTES = [
  "GET /api/health",
  "GET /api/ready",
  "POST /api/activate",
  "POST /api/auth/login",
  "POST /api/auth/logout",
];

const ROUTES: RouteRow[] = [
  // --- identity ---
  { method: "get", template: "/api/me", path: () => "/api/me", expect: { anon: 401, stuOwn: 200, supOwn: 200 }, ac: "AC-R-01" },

  // --- projects (F-08, F-12) ---
  { method: "get", template: "/api/projects", path: () => "/api/projects", expect: { anon: 401, stuOwn: 200, stuOther: 200, supOwn: 200, supOther: 200 }, ac: "AC-R-01 (+ scoping below)" },
  {
    method: "post", template: "/api/projects", path: () => "/api/projects",
    body: (ids) => ({ name: `RA attach ${Date.now()}`, description: "", teamId: ids.teamA }),
    expect: { anon: 401, stuOwn: 403, supOther: 404 }, ac: "AC-R-02",
  },
  { method: "get", template: "/api/projects/:id", path: (i) => `/api/projects/${i.projectA}`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },
  { method: "get", template: "/api/projects/:id/progress", path: (i) => `/api/projects/${i.projectA}/progress`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },
  { method: "get", template: "/api/projects/:id/milestones", path: (i) => `/api/projects/${i.projectA}/milestones`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },
  {
    method: "post", template: "/api/projects/:id/milestones", path: (i) => `/api/projects/${i.projectA}/milestones`,
    body: () => ({ name: `RA forbidden ${Date.now()}`, description: "", deadline: FUTURE }),
    expect: { anon: 401, stuOwn: 403, stuOther: 403, supOther: 404 }, ac: "AC-02-03, AC-R-02",
  },

  // --- teams / memberships (F-11, F-13) ---
  { method: "get", template: "/api/teams", path: () => "/api/teams", expect: { anon: 401, stuOwn: 403, supOwn: 200, supOther: 200 }, ac: "AC-R-01, AC-R-02 (+ scoping below)" },
  { method: "post", template: "/api/teams", path: () => "/api/teams", body: () => ({ name: `RA team ${Date.now()}` }), expect: { anon: 401, stuOwn: 403 }, ac: "AC-R-02" },
  { method: "delete", template: "/api/memberships/:id", path: (i) => `/api/memberships/${i.membershipA}`, expect: { anon: 401, stuOwn: 403, supOther: 404 }, ac: "AC-R-02" },

  // --- board (F-16, F-17) ---
  { method: "get", template: "/api/board", path: () => "/api/board", expect: { anon: 401, stuOwn: 403, supOwn: 200, supOther: 200 }, ac: "AC-R-01, AC-R-02 (+ scoping below)" },
  { method: "get", template: "/api/board/summary", path: () => "/api/board/summary", expect: { anon: 401, stuOwn: 403, supOwn: 200, supOther: 200 }, ac: "AC-R-01, AC-R-02 (+ scoping below)" },

  // --- milestones (F-04…F-07, F-14, F-15) ---
  { method: "get", template: "/api/milestones/:id", path: (i) => `/api/milestones/${i.milestoneA}`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },
  {
    method: "patch", template: "/api/milestones/:id", path: (i) => `/api/milestones/${i.milestoneA}`,
    body: () => ({ description: "forbidden edit" }),
    expect: { anon: 401, stuOwn: 403, stuOther: 403, supOther: 404 }, ac: "AC-15-07, AC-R-02",
  },
  { method: "delete", template: "/api/milestones/:id", path: (i) => `/api/milestones/${i.milestoneA}`, expect: { anon: 401, stuOwn: 403, stuOther: 403, supOther: 404 }, ac: "AC-15-07, AC-R-02" },
  { method: "get", template: "/api/milestones/:id/submission", path: (i) => `/api/milestones/${i.milestoneA}/submission`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },
  {
    method: "put", template: "/api/milestones/:id/submission", path: (i) => `/api/milestones/${i.milestoneA}/submission`,
    body: () => ({ title: "forbidden", description: "", link: "https://example.com/ra" }),
    expect: { anon: 401, stuOther: 404, supOwn: 403, supOther: 403 }, ac: "AC-02-05, AC-02-02, AC-R-02",
  },
  { method: "get", template: "/api/milestones/:id/revisions", path: (i) => `/api/milestones/${i.milestoneA}/revisions`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },
  {
    method: "post", template: "/api/milestones/:id/feedback", path: (i) => `/api/milestones/${i.milestoneA}/feedback`,
    body: () => ({ text: "forbidden feedback" }),
    expect: { anon: 401, stuOwn: 403, stuOther: 403, supOther: 404 }, ac: "AC-02-03, AC-R-02",
  },
  { method: "get", template: "/api/milestones/:id/feedback", path: (i) => `/api/milestones/${i.milestoneA}/feedback`, expect: { anon: 401, stuOwn: 200, stuOther: 404, supOwn: 200, supOther: 404 }, ac: "AC-02-02, AC-02-04" },

  // --- invitations (F-09) ---
  { method: "get", template: "/api/invitations", path: (i) => `/api/invitations?teamId=${i.teamA}`, expect: { anon: 401, stuOwn: 403, supOwn: 200, supOther: 404 }, ac: "AC-R-02" },
  {
    method: "post", template: "/api/invitations", path: () => "/api/invitations",
    body: (i) => ({ email: `ra-forbidden-${Date.now()}@student.university.ac.th`, name: "RA Forbidden", teamId: i.teamA }),
    expect: { anon: 401, stuOwn: 403, supOther: 404 }, ac: "AC-R-02",
  },
  { method: "delete", template: "/api/invitations/:id", path: (i) => `/api/invitations/${i.invitationA}`, expect: { anon: 401, stuOwn: 403, supOther: 404 }, ac: "AC-R-02" },
];

/** Every "METHOD /path" registered in the Express app (Express 4 router stack), excluding the SPA fallback. */
function registeredApiRoutes(app: Express): string[] {
  const found: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mountOf = (layer: any): string => {
    if (!layer.regexp || layer.regexp.fast_slash) return "";
    return layer.regexp.source
      .replace("^\\", "")
      .replace("\\/?(?=\\/|$)", "")
      .replace(/\\\//g, "/");
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const walk = (stack: any[], prefix: string) => {
    for (const layer of stack) {
      if (layer.route) {
        const path = prefix + (layer.route.path === "/" ? "" : layer.route.path);
        for (const m of Object.keys(layer.route.methods)) found.push(`${m.toUpperCase()} ${path || "/"}`);
      } else if (layer.name === "router" && layer.handle?.stack) {
        walk(layer.handle.stack, prefix + mountOf(layer));
      }
    }
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  walk((app as any)._router.stack, "");
  return found.filter((r) => r.split(" ")[1].startsWith("/api")).sort();
}

describe("F-R1 Route-table authorization (AC-R-01, AC-R-02; AC-02-02…05)", () => {
  const prisma = new PrismaClient();
  const app = createApp({ prisma, clock: new FixedClock(T0) });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cookies: Record<Persona, string | null> = { anon: null, stuOwn: "", stuOther: "", supOwn: "", supOther: "" };
  const ids: Ids = { projectA: "", teamA: "", milestoneA: "", invitationA: "", membershipA: "" };
  let projectB = "";

  async function user(role: Role, label: string) {
    const domain = role === Role.STUDENT ? "student.university.ac.th" : "university.ac.th";
    const u = await prisma.user.create({
      data: {
        email: `ra-${label}-${uid()}@${domain}`,
        name: `RA ${label}`,
        role,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    const res = await request(app).post("/api/auth/login").send({ email: u.email, password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
    return { user: u, cookie: res.headers["set-cookie"][0] as string };
  }

  function send(row: RouteRow, persona: Persona) {
    let req = request(app)[row.method](row.path(ids));
    const cookie = cookies[persona];
    if (cookie) req = req.set("Cookie", cookie);
    return row.body ? req.send(row.body(ids)) : req;
  }

  beforeAll(async () => {
    const supOwn = await user(Role.SUPERVISOR, "sup-own");
    const supOther = await user(Role.SUPERVISOR, "sup-other");
    cookies.supOwn = supOwn.cookie;
    cookies.supOther = supOther.cookie;

    const a = await request(app).post("/api/projects").set("Cookie", cookies.supOwn)
      .send({ name: `RA Project A ${uid()}`, description: "", teamName: `RA Team A ${uid()}` });
    expect(a.status).toBe(201);
    ids.projectA = a.body.project.id;
    ids.teamA = a.body.project.teamId;
    const b = await request(app).post("/api/projects").set("Cookie", cookies.supOther)
      .send({ name: `RA Project B ${uid()}`, description: "", teamName: `RA Team B ${uid()}` });
    expect(b.status).toBe(201);
    projectB = b.body.project.id;

    const stuOwn = await user(Role.STUDENT, "stu-own");
    const stuOther = await user(Role.STUDENT, "stu-other");
    await prisma.membership.create({ data: { userId: stuOwn.user.id, teamId: ids.teamA } });
    await prisma.membership.create({ data: { userId: stuOther.user.id, teamId: b.body.project.teamId } });
    // re-login so the session reflects the membership
    for (const [p, u] of [["stuOwn", stuOwn.user], ["stuOther", stuOther.user]] as const) {
      const res = await request(app).post("/api/auth/login").send({ email: u.email, password: DEMO_PASSWORD });
      cookies[p] = res.headers["set-cookie"][0];
    }

    // a second member of Team A whose Membership is the target of DELETE /api/memberships/:id
    const extra = await user(Role.STUDENT, "stu-extra");
    ids.membershipA = (await prisma.membership.create({ data: { userId: extra.user.id, teamId: ids.teamA } })).id;

    const m = await request(app).post(`/api/projects/${ids.projectA}/milestones`).set("Cookie", cookies.supOwn)
      .send({ name: `RA Milestone A ${uid()}`, description: "", deadline: FUTURE });
    expect(m.status).toBe(201);
    ids.milestoneA = m.body.milestone.id;

    const inv = await request(app).post("/api/invitations").set("Cookie", cookies.supOwn)
      .send({ email: `ra-invitee-${uid()}@student.university.ac.th`, name: "RA Invitee", teamId: ids.teamA });
    expect(inv.status).toBe(201);
    ids.invitationA = inv.body.invitation.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("TEST-R-INV: the table covers every API route registered in the app (nothing added without an authorization row)", () => {
    const tabled = [...ROUTES.map((r) => `${r.method.toUpperCase()} ${r.template}`), ...PUBLIC_ROUTES].sort();
    expect(registeredApiRoutes(app)).toEqual(tabled);
  });

  it("TEST-R-01 (AC-R-01, NFR-01, AC-02-01): every protected route returns 401 JSON with no domain data when there is no session", async () => {
    for (const row of ROUTES) {
      const res = await send(row, "anon");
      expect(res.status, `${row.method.toUpperCase()} ${row.template}`).toBe(401);
      expect(res.body, `${row.method.toUpperCase()} ${row.template}`).toEqual({
        error: { code: "UNAUTHENTICATED", message: expect.any(String) },
      });
    }
  });

  it("TEST-R-02 (AC-R-02, NFR-02, AC-02-02…05): every route enforces role (403) and ownership (404) per persona; allowed reads return 200", async () => {
    const failures: string[] = [];
    for (const row of ROUTES) {
      for (const [persona, status] of Object.entries(row.expect) as [Persona, number][]) {
        if (persona === "anon") continue;
        const res = await send(row, persona);
        if (res.status !== status) {
          failures.push(`${row.method.toUpperCase()} ${row.template} as ${persona}: expected ${status}, got ${res.status} (${row.ac})`);
        }
        if (status === 403) expect(res.body.error?.code).toBe("FORBIDDEN");
        if (status === 404) expect(res.body.error?.code).toBe("NOT_FOUND");
      }
    }
    expect(failures).toEqual([]);
  });

  it("TEST-R-02b (AC-R-02, BR-17): list endpoints never return another owner's records", async () => {
    const projOther = await request(app).get("/api/projects").set("Cookie", cookies.stuOther!);
    expect(projOther.body.projects.map((p: { id: string }) => p.id)).not.toContain(ids.projectA);
    const projSupOther = await request(app).get("/api/projects").set("Cookie", cookies.supOther!);
    const supOtherIds = projSupOther.body.projects.map((p: { id: string }) => p.id);
    expect(supOtherIds).toContain(projectB);
    expect(supOtherIds).not.toContain(ids.projectA);

    const teams = await request(app).get("/api/teams").set("Cookie", cookies.supOther!);
    expect(teams.body.teams.map((t: { id: string }) => t.id)).not.toContain(ids.teamA);

    const board = await request(app).get("/api/board").set("Cookie", cookies.supOther!);
    expect(board.body.rows.map((r: { projectId: string }) => r.projectId)).not.toContain(ids.projectA);
    const summary = await request(app).get("/api/board/summary").set("Cookie", cookies.supOther!);
    expect(summary.body.byProject.map((p: { projectId: string }) => p.projectId)).not.toContain(ids.projectA);

    const invites = await request(app).get("/api/invitations").set("Cookie", cookies.supOther!);
    expect(invites.body.invitations.map((v: { id: string }) => v.id)).not.toContain(ids.invitationA);
  });

  it("TEST-R-02c (AC-R-02): forbidden writes changed nothing", async () => {
    const m = await prisma.milestone.findUniqueOrThrow({ where: { id: ids.milestoneA } });
    expect(m.description).toBe("");
    expect(await prisma.submission.count({ where: { milestoneId: ids.milestoneA } })).toBe(0);
    expect(await prisma.feedback.count({ where: { milestoneId: ids.milestoneA } })).toBe(0);
    expect(await prisma.membership.findUnique({ where: { id: ids.membershipA } })).not.toBeNull();
    expect((await prisma.invitation.findUniqueOrThrow({ where: { id: ids.invitationA } })).status).toBe("PENDING");
    expect(await prisma.milestone.count({ where: { projectId: ids.projectA } })).toBe(1);
    expect(await prisma.project.count({ where: { teamId: ids.teamA } })).toBe(1);
  });
});
