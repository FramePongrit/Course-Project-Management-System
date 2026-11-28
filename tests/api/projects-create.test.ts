import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-12 Project + Team creation (FR-08, BR-13, BR-17) — contract
 * docs/sprints/sprint-2/F-12-project-creation.md (TEST-12-01..07). Issue #65.
 */
describe("F-12 Project + Team creation API", () => {
  const prisma = new PrismaClient();
  const clock = new FixedClock("2026-12-01T00:00:00.000Z");
  const app = createApp({ prisma, clock });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let supId = "";
  let supCookie = "";
  let annCookie = "";
  let aliceCookie = "";
  let teamBetaId = "";

  async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0];
  }

  beforeAll(async () => {
    // Dedicated test Supervisor so seeded Prof. Somchai's single Project is untouched (TEST-FR-10).
    const sup = await prisma.user.create({
      data: {
        email: `f12-sup-${uid()}@university.ac.th`,
        name: "F12 Test Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    supId = sup.id;
    supCookie = await login(sup.email);
    annCookie = await login("dr.ann@university.ac.th");
    aliceCookie = await login("alice@student.university.ac.th");
    const beta = await prisma.team.findUniqueOrThrow({ where: { name: "Team Beta" } });
    teamBetaId = beta.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("TEST-12-01 (AC-12-01): Supervisor creates Project + new Team atomically; usable for Milestones", async () => {
    const projectName = `Proj New-${uid()}`;
    const teamName = `Team New-${uid()}`;
    const res = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: projectName, description: "New sprint 2 project", teamName });

    expect(res.status).toBe(201);
    expect(res.body.project).toMatchObject({
      name: projectName,
      description: "New sprint 2 project",
      teamName,
    });
    const projectId = res.body.project.id as string;
    const teamId = res.body.project.teamId as string;

    const dbTeam = await prisma.team.findUniqueOrThrow({ where: { id: teamId } });
    expect(dbTeam.supervisorId).toBe(supId);

    const list = await request(app).get("/api/projects").set("Cookie", supCookie);
    expect(list.status).toBe(200);
    expect(list.body.projects.map((p: { id: string }) => p.id)).toContain(projectId);

    const detail = await request(app).get(`/api/projects/${projectId}`).set("Cookie", supCookie);
    expect(detail.status).toBe(200);
    expect(detail.body.project.name).toBe(projectName);

    const ms = await request(app)
      .post(`/api/projects/${projectId}/milestones`)
      .set("Cookie", supCookie)
      .send({ name: "M1 Kickoff", description: "", deadline: "2026-12-10T10:00:00.000Z" });
    expect(ms.status).toBe(201);
  });

  it("TEST-12-02 (AC-12-02): duplicate teamName -> 409 CONFLICT and no Project created (atomicity, BR-13)", async () => {
    const projectName = `Proj Atom-${uid()}`;
    const res = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: projectName, description: "Should roll back", teamName: "Team Alpha" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
    expect(await prisma.project.count({ where: { name: projectName } })).toBe(0);
  });

  it("TEST-12-03 (AC-12-03): attach Project to own project-less Team via teamId -> 201", async () => {
    const teamName = `Team Attach-${uid()}`;
    const createdTeam = await request(app).post("/api/teams").set("Cookie", supCookie).send({ name: teamName });
    expect(createdTeam.status).toBe(201);
    const teamId = createdTeam.body.team.id as string;

    const projectName = `Proj Attach-${uid()}`;
    const res = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: projectName, description: "Attached", teamId });

    expect(res.status).toBe(201);
    expect(res.body.project).toMatchObject({ name: projectName, teamId, teamName });
  });

  it("TEST-12-04 (AC-12-04): teamId of own Team that already has a Project -> 409 CONFLICT", async () => {
    const first = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `Proj First-${uid()}`, teamName: `Team Taken-${uid()}` });
    expect(first.status).toBe(201);
    const takenTeamId = first.body.project.teamId as string;

    const dup = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `Proj Second-${uid()}`, teamId: takenTeamId });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("CONFLICT");
  });

  it("TEST-12-05 (AC-12-05): teamId of another Supervisor's Team or unknown id -> 404", async () => {
    const other = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `Proj Other-${uid()}`, teamId: teamBetaId });
    expect(other.status).toBe(404);

    const unknown = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `Proj Unknown-${uid()}`, teamId: "nonexistent-team-id" });
    expect(unknown.status).toBe(404);
  });

  it("TEST-12-06 (AC-12-06): invalid payloads (both/neither teamName & teamId, empty name, 2001-char description) -> 422", async () => {
    const marker = `Proj Bad-${uid()}`;
    const badBodies = [
      { name: marker, teamName: `T1-${uid()}`, teamId: "some-id" },
      { name: marker },
      { name: "   ", teamName: `T2-${uid()}` },
      { name: marker, description: "x".repeat(2001), teamName: `T3-${uid()}` },
    ];
    for (const body of badBodies) {
      const res = await request(app).post("/api/projects").set("Cookie", supCookie).send(body);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION");
    }
    expect(await prisma.project.count({ where: { name: marker } })).toBe(0);
  });

  it("TEST-12-07 (AC-12-07): Student POST -> 403; anonymous -> 401; other Supervisor cannot GET created Project (404)", async () => {
    const teamName = `Team Iso-${uid()}`;
    const projName = `Proj Iso-${uid()}`;
    expect((await request(app).post("/api/projects").set("Cookie", aliceCookie).send({ name: projName, teamName })).status).toBe(403);
    expect((await request(app).post("/api/projects").send({ name: projName, teamName })).status).toBe(401);

    const created = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: projName, description: "Isolated", teamName });
    expect(created.status).toBe(201);
    const otherGet = await request(app).get(`/api/projects/${created.body.project.id}`).set("Cookie", annCookie);
    expect(otherGet.status).toBe(404);
  });
});
