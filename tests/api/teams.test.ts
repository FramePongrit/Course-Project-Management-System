import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-11 Team creation (FR-07, FR-10, BR-13, BR-17) — contract
 * docs/sprints/sprint-2/F-11-team-creation.md (TEST-11-01..06). Issue #65.
 */
describe("F-11 Team creation API", () => {
  const prisma = new PrismaClient();
  const app = createApp({ prisma });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let supId = "";
  let supCookie = "";
  let somchaiCookie = "";
  let aliceCookie = "";
  let annId = "";

  async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0];
  }

  beforeAll(async () => {
    // Dedicated test Supervisor so seeded Prof. Somchai's project/team set is untouched (TEST-FR-10).
    const sup = await prisma.user.create({
      data: {
        email: `f11-sup-${uid()}@university.ac.th`,
        name: "F11 Test Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    supId = sup.id;
    supCookie = await login(sup.email);
    somchaiCookie = await login("prof.somchai@university.ac.th");
    aliceCookie = await login("alice@student.university.ac.th");
    const ann = await prisma.user.findUniqueOrThrow({ where: { email: "dr.ann@university.ac.th" } });
    annId = ann.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("TEST-11-01 (AC-11-01): Supervisor creates a Team assigned to self and sees it in GET /api/teams", async () => {
    const name = `Team X-${uid()}`;
    const res = await request(app).post("/api/teams").set("Cookie", supCookie).send({ name });
    expect(res.status).toBe(201);
    expect(res.body.team).toMatchObject({ name, supervisorId: supId });
    expect(typeof res.body.team.id).toBe("string");
    expect(typeof res.body.team.createdAt).toBe("string");

    const row = await prisma.team.findUniqueOrThrow({ where: { id: res.body.team.id } });
    expect(row.supervisorId).toBe(supId);

    const list = await request(app).get("/api/teams").set("Cookie", supCookie);
    expect(list.status).toBe(200);
    const found = list.body.teams.find((t: { id: string }) => t.id === res.body.team.id);
    expect(found).toMatchObject({
      id: res.body.team.id,
      name,
      locked: false,
      project: null,
      members: [],
    });
  });

  it("TEST-11-02 (AC-11-02): duplicate Team name (exact, trimmed spaces, or concurrent) -> 409 CONFLICT (BR-13)", async () => {
    const name = `Team Dup-${uid()}`;
    expect((await request(app).post("/api/teams").set("Cookie", supCookie).send({ name })).status).toBe(201);

    const exact = await request(app).post("/api/teams").set("Cookie", supCookie).send({ name });
    expect(exact.status).toBe(409);
    expect(exact.body.error.code).toBe("CONFLICT");

    const padded = await request(app).post("/api/teams").set("Cookie", supCookie).send({ name: `  ${name}  ` });
    expect(padded.status).toBe(409);
    expect(padded.body.error.code).toBe("CONFLICT");

    expect(await prisma.team.count({ where: { name } })).toBe(1);

    const raceName = `Team Race-${uid()}`;
    const [r1, r2] = await Promise.all([
      request(app).post("/api/teams").set("Cookie", supCookie).send({ name: raceName }),
      request(app).post("/api/teams").set("Cookie", supCookie).send({ name: raceName }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
    expect(await prisma.team.count({ where: { name: raceName } })).toBe(1);
  });

  it("TEST-11-03 (AC-11-03): empty, whitespace-only, or 101-char Team name -> 422 VALIDATION, nothing persisted", async () => {
    const longName = "T".repeat(101);
    for (const bad of ["", "   ", longName]) {
      const res = await request(app).post("/api/teams").set("Cookie", supCookie).send({ name: bad });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION");
    }
    expect(await prisma.team.count({ where: { name: { in: ["", "   ", longName] } } })).toBe(0);
  });

  it("TEST-11-04 (AC-11-04): body supervisorId of another Supervisor is ignored; Team belongs to caller (BR-17)", async () => {
    const name = `Team Own-${uid()}`;
    const res = await request(app)
      .post("/api/teams")
      .set("Cookie", supCookie)
      .send({ name, supervisorId: annId });
    expect(res.status).toBe(201);
    expect(res.body.team.supervisorId).toBe(supId);
    const row = await prisma.team.findUniqueOrThrow({ where: { id: res.body.team.id } });
    expect(row.supervisorId).toBe(supId);
  });

  it("TEST-11-05 (AC-11-05): Student POST/GET -> 403; anonymous POST/GET -> 401", async () => {
    const name = `Team NoPerm-${uid()}`;
    expect((await request(app).post("/api/teams").set("Cookie", aliceCookie).send({ name })).status).toBe(403);
    expect((await request(app).get("/api/teams").set("Cookie", aliceCookie)).status).toBe(403);
    expect((await request(app).post("/api/teams").send({ name })).status).toBe(401);
    expect((await request(app).get("/api/teams")).status).toBe(401);
  });

  it("TEST-11-06 (AC-11-06): Prof. Somchai lists only own Teams; Team Alpha is locked with Alice & Bob; no Team Beta", async () => {
    const res = await request(app).get("/api/teams").set("Cookie", somchaiCookie);
    expect(res.status).toBe(200);
    const teams = res.body.teams as Array<{
      name: string;
      locked: boolean;
      project: { id: string; name: string } | null;
      members: Array<{ membershipId: string; userId: string; name: string; email: string }>;
    }>;
    const names = teams.map((t) => t.name);
    expect(names).toContain("Team Alpha");
    expect(names).not.toContain("Team Beta");

    const alpha = teams.find((t) => t.name === "Team Alpha")!;
    expect(alpha.locked).toBe(true);
    expect(alpha.project).not.toBeNull();
    const memberEmails = alpha.members.map((m) => m.email).sort();
    expect(memberEmails).toEqual([
      "alice@student.university.ac.th",
      "bob@student.university.ac.th",
    ]);
    for (const m of alpha.members) {
      expect(typeof m.membershipId).toBe("string");
      expect(typeof m.userId).toBe("string");
    }
  });
});
