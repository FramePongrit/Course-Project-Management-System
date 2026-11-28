import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-16 Supervisor Progress Board (FR-22, BR-16, BR-17, BR-22) — contract
 * docs/sprints/sprint-3/F-16-progress-board.md v0.2 (TEST-16-01..09). Issue #67.
 */
describe("F-16 Supervisor Progress Board API", () => {
  const prisma = new PrismaClient();
  const T0 = "2026-12-01T00:00:00.000Z";
  const clock = new FixedClock(T0);
  const app = createApp({ prisma, clock });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let supCookie = "";
  let somchaiCookie = "";
  let aliceCookie = "";
  let student1Cookie = "";
  let p1Id = "";
  let t1Id = "";
  let p2Id = "";
  let t2Id = "";
  let openMsId = "";
  let annProjectId = "";
  let annTeamId = "";

  async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0];
  }

  beforeAll(async () => {
    const sup = await prisma.user.create({
      data: {
        email: `f16-sup-${uid()}@university.ac.th`,
        name: "F16 Test Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    supCookie = await login(sup.email);
    somchaiCookie = await login("prof.somchai@university.ac.th");
    aliceCookie = await login("alice@student.university.ac.th");

    const annTeam = await prisma.team.findUniqueOrThrow({ where: { name: "Team Beta" }, include: { project: true } });
    annTeamId = annTeam.id;
    annProjectId = annTeam.project!.id;

    // Create 2 Projects + Teams for our test Supervisor
    const r1 = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `Board P1-${uid()}`, description: "P1", teamName: `Board T1-${uid()}` });
    expect(r1.status).toBe(201);
    p1Id = r1.body.project.id;
    t1Id = r1.body.project.teamId;

    const r2 = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `Board P2-${uid()}`, description: "P2", teamName: `Board T2-${uid()}` });
    expect(r2.status).toBe(201);
    p2Id = r2.body.project.id;
    t2Id = r2.body.project.teamId;

    // Attach a Student to T1 so we can test cross-feature live submission update (AC-16-09)
    const stuEmail = `f16-stu-${uid()}@student.university.ac.th`;
    const stu = await prisma.user.create({
      data: {
        email: stuEmail,
        name: "F16 Student",
        role: Role.STUDENT,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    await prisma.membership.create({ data: { userId: stu.id, teamId: t1Id } });
    student1Cookie = await login(stuEmail);

    // Seed milestones in all 5 states across P1 & P2 at clock T0 (2026-12-01T00:00Z):
    // 1) Open milestone on P1 (with 24h grace)
    const mOpen = await request(app)
      .post(`/api/projects/${p1Id}/milestones`)
      .set("Cookie", supCookie)
      .send({ name: "M-Open", description: "", deadline: "2026-12-10T00:00:00.000Z", gracePeriodHours: 24 });
    expect(mOpen.status).toBe(201);
    openMsId = mOpen.body.milestone.id;

    // 2) Submitted milestone on P1
    const mSub = await request(app)
      .post(`/api/projects/${p1Id}/milestones`)
      .set("Cookie", supCookie)
      .send({ name: "M-Submitted", description: "", deadline: "2026-12-11T00:00:00.000Z" });
    expect(mSub.status).toBe(201);
    await request(app)
      .put(`/api/milestones/${mSub.body.milestone.id}/submission`)
      .set("Cookie", student1Cookie)
      .send({ title: "Sub 1", description: "", link: "https://example.com/1" });

    // 3) Completed milestone on P1
    const mComp = await request(app)
      .post(`/api/projects/${p1Id}/milestones`)
      .set("Cookie", supCookie)
      .send({ name: "M-Completed", description: "", deadline: "2026-12-12T00:00:00.000Z" });
    expect(mComp.status).toBe(201);
    await request(app)
      .put(`/api/milestones/${mComp.body.milestone.id}/submission`)
      .set("Cookie", student1Cookie)
      .send({ title: "Sub 2", description: "", link: "https://example.com/2" });
    await request(app)
      .post(`/api/milestones/${mComp.body.milestone.id}/feedback`)
      .set("Cookie", supCookie)
      .send({ text: "Well done" });

    // 4) Missed milestone on P2 (past deadline, no submission)
    await prisma.milestone.create({
      data: {
        projectId: p2Id,
        name: "M-Missed",
        description: "",
        deadline: new Date("2026-11-20T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: sup.id,
      },
    });

    // 5) Awaiting Feedback milestone on P2 (past deadline, submission exists, no feedback)
    const mAwait = await prisma.milestone.create({
      data: {
        projectId: p2Id,
        name: "M-Awaiting",
        description: "",
        deadline: new Date("2026-11-22T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: sup.id,
      },
    });
    await prisma.submission.create({
      data: {
        milestoneId: mAwait.id,
        teamId: t2Id,
        title: "Past Sub",
        description: "",
        link: "https://example.com/past",
        firstSubmittedById: stu.id,
        firstSubmittedAt: new Date("2026-11-21T00:00:00.000Z"),
        lastUpdatedById: stu.id,
        lastUpdatedAt: new Date("2026-11-21T00:00:00.000Z"),
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("TEST-16-01 (AC-16-01): Prof. Somchai sees only his own Projects' milestones, never Dr. Ann's", async () => {
    const res = await request(app).get("/api/board").set("Cookie", somchaiCookie);
    expect(res.status).toBe(200);
    expect(res.body.rows.length).toBeGreaterThan(0);
    const projectNames = res.body.rows.map((r: { projectName: string }) => r.projectName);
    expect(projectNames).not.toContain("Smart Campus Transit");
    expect(res.body.options.statuses).toEqual([
      "Open",
      "Submitted",
      "Awaiting Feedback",
      "Completed",
      "Missed",
    ]);
  });

  it("TEST-16-02 (AC-16-02): filter by own projectId returns only that Project's rows", async () => {
    const res = await request(app).get(`/api/board?projectId=${p1Id}`).set("Cookie", supCookie);
    expect(res.status).toBe(200);
    expect(res.body.rows.length).toBe(3);
    for (const r of res.body.rows) {
      expect(r.projectId).toBe(p1Id);
    }
  });

  it("TEST-16-03 (AC-16-03): filter by own teamId returns only that Team's rows", async () => {
    const res = await request(app).get(`/api/board?teamId=${t2Id}`).set("Cookie", supCookie);
    expect(res.status).toBe(200);
    expect(res.body.rows.length).toBe(2);
    for (const r of res.body.rows) {
      expect(r.teamId).toBe(t2Id);
    }
  });

  it("TEST-16-04 (AC-16-04): filter by each of the 5 statuses returns exact matching rows", async () => {
    for (const status of ["Open", "Submitted", "Awaiting Feedback", "Completed", "Missed"]) {
      const res = await request(app)
        .get(`/api/board?status=${encodeURIComponent(status)}`)
        .set("Cookie", supCookie);
      expect(res.status).toBe(200);
      expect(res.body.rows.length).toBe(1);
      expect(res.body.rows[0].status).toBe(status);
    }
  });

  it("TEST-16-05 (AC-16-05): combined projectId + status with no match returns 200 and rows: []", async () => {
    const res = await request(app)
      .get(`/api/board?projectId=${p2Id}&status=Completed`)
      .set("Cookie", supCookie);
    expect(res.status).toBe(200);
    expect(res.body.rows).toEqual([]);
  });

  it("TEST-16-06 (AC-16-06): invalid status query (Late, missed) -> 422 VALIDATION", async () => {
    for (const bad of ["Late", "missed"]) {
      const res = await request(app).get(`/api/board?status=${bad}`).set("Cookie", supCookie);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION");
    }
  });

  it("TEST-16-07 (AC-16-07): projectId/teamId of another Supervisor or unknown id -> 404", async () => {
    expect((await request(app).get(`/api/board?projectId=${annProjectId}`).set("Cookie", supCookie)).status).toBe(404);
    expect((await request(app).get(`/api/board?teamId=${annTeamId}`).set("Cookie", supCookie)).status).toBe(404);
    expect((await request(app).get("/api/board?projectId=unknown-id").set("Cookie", supCookie)).status).toBe(404);
    expect((await request(app).get("/api/board?teamId=unknown-id").set("Cookie", supCookie)).status).toBe(404);
  });

  it("TEST-16-08 (AC-16-08): Student -> 403; anonymous -> 401", async () => {
    expect((await request(app).get("/api/board").set("Cookie", aliceCookie)).status).toBe(403);
    expect((await request(app).get("/api/board")).status).toBe(401);
  });

  it("TEST-16-09 (AC-16-09): board status/late/grace match GET /projects/:id/progress; updates after student submit", async () => {
    const [boardBefore, progBefore] = await Promise.all([
      request(app).get(`/api/board?projectId=${p1Id}`).set("Cookie", supCookie),
      request(app).get(`/api/projects/${p1Id}/progress`).set("Cookie", supCookie),
    ]);
    expect(boardBefore.status).toBe(200);
    expect(progBefore.status).toBe(200);

    for (const row of boardBefore.body.rows) {
      const pm = progBefore.body.milestones.find((m: { id: string }) => m.id === row.milestoneId);
      expect(pm).toBeDefined();
      expect(row.status).toBe(pm.status);
      expect(row.gracePeriodHours).toBe(pm.gracePeriodHours);
      expect(row.submissionCutoff).toBe(pm.submissionCutoff);
      expect(row.late).toBe(pm.submission ? pm.submission.late : null);
    }

    // Student submits to the Open milestone -> board immediately shows Submitted (late: false)
    const put = await request(app)
      .put(`/api/milestones/${openMsId}/submission`)
      .set("Cookie", student1Cookie)
      .send({ title: "Live Submit", description: "", link: "https://example.com/live" });
    expect(put.status).toBe(200);

    const boardAfter = await request(app).get(`/api/board?projectId=${p1Id}`).set("Cookie", supCookie);
    const updatedRow = boardAfter.body.rows.find((r: { milestoneId: string }) => r.milestoneId === openMsId);
    expect(updatedRow.status).toBe("Submitted");
    expect(updatedRow.late).toBe(false);
    expect(updatedRow.gracePeriodHours).toBe(24);
  });
});
