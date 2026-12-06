import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { MILESTONE_STATUSES } from "../../src/services/status";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-17 Supervisor Summary / Report (FR-23, BR-16, BR-17) — contract
 * docs/sprints/sprint-3/F-17-summary-report.md (TEST-17-01..06). Issue #81.
 */
describe("F-17 Supervisor Summary / Report API", () => {
  const prisma = new PrismaClient();
  const T0 = "2026-12-01T00:00:00.000Z";
  const clock = new FixedClock(T0);
  const app = createApp({ prisma, clock });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let somchaiCookie = "";
  let aliceCookie = "";
  let emptySupCookie = "";
  let testSupId = "";
  let testSupCookie = "";
  let testProjectId = "";
  let missedMsId = "";
  let openMsId = "";
  let annProjectId = "";

  async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0];
  }

  beforeAll(async () => {
    somchaiCookie = await login("prof.somchai@university.ac.th");
    aliceCookie = await login("alice@student.university.ac.th");

    const annTeam = await prisma.team.findUniqueOrThrow({
      where: { name: "Team Beta" },
      include: { project: true },
    });
    annProjectId = annTeam.project!.id;

    // Supervisor with no teams/projects (TEST-17-05)
    const emptySup = await prisma.user.create({
      data: {
        email: `f17-empty-sup-${uid()}@university.ac.th`,
        name: "F17 Empty Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    emptySupCookie = await login(emptySup.email);

    // Dedicated Supervisor with 1 Project containing milestones across all 5 statuses
    // (isolated from parallel suites that create milestones in Prof. Somchai's project)
    const testSup = await prisma.user.create({
      data: {
        email: `f17-sup-${uid()}@university.ac.th`,
        name: "F17 Test Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    testSupId = testSup.id;
    testSupCookie = await login(testSup.email);

    const projRes = await request(app)
      .post("/api/projects")
      .set("Cookie", testSupCookie)
      .send({
        name: `Summary Proj ${uid()}`,
        description: "F-17 test project",
        teamName: `Summary Team ${uid()}`,
      });
    expect(projRes.status).toBe(201);
    testProjectId = projRes.body.project.id;
    const testTeamId = projRes.body.project.teamId;

    const stuEmail = `f17-stu-${uid()}@student.university.ac.th`;
    const stu = await prisma.user.create({
      data: {
        email: stuEmail,
        name: "F17 Student",
        role: Role.STUDENT,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    await prisma.membership.create({ data: { userId: stu.id, teamId: testTeamId } });
    const stuCookie = await login(stuEmail);

    // 1) Missed (past deadline, no submission)
    const missed = await prisma.milestone.create({
      data: {
        projectId: testProjectId,
        name: "F17 Missed Milestone",
        description: "",
        deadline: new Date("2026-11-20T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: testSupId,
      },
    });
    missedMsId = missed.id;

    // 2) Open (future deadline, no submission)
    const open = await prisma.milestone.create({
      data: {
        projectId: testProjectId,
        name: "F17 Open Milestone",
        description: "",
        deadline: new Date("2026-12-20T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: testSupId,
      },
    });
    openMsId = open.id;

    // 3) Submitted (future deadline, submission, no feedback)
    const mSub = await prisma.milestone.create({
      data: {
        projectId: testProjectId,
        name: "F17 Submitted Milestone",
        description: "",
        deadline: new Date("2026-12-21T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: testSupId,
      },
    });
    expect(
      (
        await request(app)
          .put(`/api/milestones/${mSub.id}/submission`)
          .set("Cookie", stuCookie)
          .send({ title: "Sub 1", description: "", link: "https://example.com/sub1" })
      ).status
    ).toBe(200);

    // 4) Completed (future deadline, submission + feedback)
    const mComp = await prisma.milestone.create({
      data: {
        projectId: testProjectId,
        name: "F17 Completed Milestone",
        description: "",
        deadline: new Date("2026-12-22T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: testSupId,
      },
    });
    expect(
      (
        await request(app)
          .put(`/api/milestones/${mComp.id}/submission`)
          .set("Cookie", stuCookie)
          .send({ title: "Sub 2", description: "", link: "https://example.com/sub2" })
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/milestones/${mComp.id}/feedback`)
          .set("Cookie", testSupCookie)
          .send({ text: "Good work" })
      ).status
    ).toBe(201);

    // 5) Awaiting Feedback (past deadline, submission, no feedback)
    const mAwait = await prisma.milestone.create({
      data: {
        projectId: testProjectId,
        name: "F17 Awaiting Milestone",
        description: "",
        deadline: new Date("2026-11-22T00:00:00.000Z"),
        gracePeriodHours: 0,
        createdById: testSupId,
      },
    });
    await prisma.submission.create({
      data: {
        milestoneId: mAwait.id,
        teamId: testTeamId,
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

  it("TEST-17-01 (AC-17-01): summary covers all 5 statuses and sum(totals) equals board rows.length", async () => {
    const [summaryRes, boardRes] = await Promise.all([
      request(app).get("/api/board/summary").set("Cookie", testSupCookie),
      request(app).get("/api/board").set("Cookie", testSupCookie),
    ]);
    expect(summaryRes.status).toBe(200);
    expect(boardRes.status).toBe(200);

    const { totals, byProject, missed } = summaryRes.body;
    expect(Object.keys(totals).sort()).toEqual([...MILESTONE_STATUSES].sort());
    const sum = MILESTONE_STATUSES.reduce((acc, s) => acc + totals[s], 0);
    expect(sum).toBe(boardRes.body.rows.length);
    expect(sum).toBe(5);
    expect(Array.isArray(byProject)).toBe(true);
    expect(Array.isArray(missed)).toBe(true);
  });

  it("TEST-17-02 (AC-17-02): each totals[s] equals GET /api/board?status=s rows.length", async () => {
    const summaryRes = await request(app).get("/api/board/summary").set("Cookie", testSupCookie);
    expect(summaryRes.status).toBe(200);

    for (const s of MILESTONE_STATUSES) {
      const boardRes = await request(app)
        .get(`/api/board?status=${encodeURIComponent(s)}`)
        .set("Cookie", testSupCookie);
      expect(boardRes.status).toBe(200);
      expect(summaryRes.body.totals[s]).toBe(boardRes.body.rows.length);
      expect(summaryRes.body.totals[s]).toBe(1);
    }
  });

  it("TEST-17-03 (AC-17-03): Missed milestone appears in missed list; non-missed milestones do not", async () => {
    const res = await request(app).get("/api/board/summary").set("Cookie", testSupCookie);
    expect(res.status).toBe(200);

    expect(res.body.totals).toEqual({
      Open: 1,
      Submitted: 1,
      "Awaiting Feedback": 1,
      Completed: 1,
      Missed: 1,
    });
    expect(res.body.missed).toHaveLength(1);
    expect(res.body.missed[0]).toMatchObject({
      milestoneId: missedMsId,
      milestoneName: "F17 Missed Milestone",
      deadline: "2026-11-20T00:00:00.000Z",
    });
    expect(res.body.missed.some((m: { milestoneId: string }) => m.milestoneId === openMsId)).toBe(false);
    expect(res.body.byProject).toHaveLength(1);
    expect(res.body.byProject[0].projectId).toBe(testProjectId);
    expect(res.body.byProject[0].counts).toEqual(res.body.totals);
  });

  it("TEST-17-04 (AC-17-04): Dr. Ann's Projects/Milestones are never counted for Prof. Somchai (BR-17)", async () => {
    const res = await request(app).get("/api/board/summary").set("Cookie", somchaiCookie);
    expect(res.status).toBe(200);

    const projectIds = res.body.byProject.map((p: { projectId: string }) => p.projectId);
    expect(projectIds).not.toContain(annProjectId);
    const missedProjectNames = res.body.missed.map((m: { projectName: string }) => m.projectName);
    expect(missedProjectNames).not.toContain("Smart Campus Transit");
  });

  it("TEST-17-05 (AC-17-05): Supervisor with no Projects gets all zeros and empty lists (200)", async () => {
    const res = await request(app).get("/api/board/summary").set("Cookie", emptySupCookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totals: {
        Open: 0,
        Submitted: 0,
        "Awaiting Feedback": 0,
        Completed: 0,
        Missed: 0,
      },
      byProject: [],
      missed: [],
    });
  });

  it("TEST-17-06 (AC-17-06): Student -> 403; anonymous -> 401", async () => {
    expect((await request(app).get("/api/board/summary").set("Cookie", aliceCookie)).status).toBe(403);
    expect((await request(app).get("/api/board/summary")).status).toBe(401);
  });
});
