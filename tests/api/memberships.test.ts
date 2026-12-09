import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-13 Membership management (FR-09, BR-12, BR-17) — contract
 * docs/sprints/sprint-2/F-13-membership.md (TEST-13-01..06). Issue #66.
 */
describe("F-13 Membership removal API", () => {
  const prisma = new PrismaClient();
  const app = createApp({ prisma });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let supCookie = "";
  let somchaiCookie = "";
  let annCookie = "";
  let aliceCookie = "";
  let bobMembershipId = "";

  async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0];
  }

  async function createUnlockedTeamWithStudent(label: string) {
    const projRes = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `F13 Proj ${label}-${uid()}`, description: "F13 test", teamName: `F13 Team ${label}-${uid()}` });
    expect(projRes.status).toBe(201);
    const { id: projectId, teamId } = projRes.body.project as { id: string; teamId: string };

    const email = `f13-${label}-${uid()}@student.university.ac.th`;
    const student = await prisma.user.create({
      data: {
        email,
        name: `Student ${label}`,
        role: Role.STUDENT,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    const membership = await prisma.membership.create({
      data: { userId: student.id, teamId },
    });
    const studentCookie = await login(email);
    return { projectId, teamId, student, membership, studentCookie };
  }

  beforeAll(async () => {
    const sup = await prisma.user.create({
      data: {
        email: `f13-sup-${uid()}@university.ac.th`,
        name: "F13 Test Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    supCookie = await login(sup.email);
    somchaiCookie = await login("prof.somchai@university.ac.th");
    annCookie = await login("dr.ann@university.ac.th");
    aliceCookie = await login("alice@student.university.ac.th");

    const bob = await prisma.user.findUniqueOrThrow({
      where: { email: "bob@student.university.ac.th" },
      include: { membership: true },
    });
    bobMembershipId = bob.membership!.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("TEST-13-01 & TEST-13-02 (AC-13-01, AC-13-02): Supervisor removes member from unlocked Team; removed student immediately loses access", async () => {
    const { projectId, teamId, student, membership, studentCookie } = await createUnlockedTeamWithStudent("rm");

    // Before removal: student sees project
    expect((await request(app).get(`/api/projects/${projectId}`).set("Cookie", studentCookie)).status).toBe(200);

    const del = await request(app).delete(`/api/memberships/${membership.id}`).set("Cookie", supCookie);
    expect(del.status).toBe(204);

    // DB membership gone, user still ACTIVE
    expect(await prisma.membership.findUnique({ where: { id: membership.id } })).toBeNull();
    const dbUser = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
    expect(dbUser.status).toBe(UserStatus.ACTIVE);

    // GET /api/teams no longer lists the member
    const teamsRes = await request(app).get("/api/teams").set("Cookie", supCookie);
    const team = teamsRes.body.teams.find((t: { id: string }) => t.id === teamId);
    expect(team.members.map((m: { userId: string }) => m.userId)).not.toContain(student.id);

    // Post-removal access loss using the pre-existing session cookie (BR-17)
    const me = await request(app).get("/api/me").set("Cookie", studentCookie);
    expect(me.status).toBe(200);
    expect(me.body.teamId).toBeUndefined();
    const proj = await request(app).get(`/api/projects/${projectId}`).set("Cookie", studentCookie);
    expect(proj.status).toBe(404);
  });

  it("TEST-13-03 (AC-13-03): Team with a Submission (Team Alpha) is locked -> 409 MEMBERSHIP_LOCKED, row unchanged (BR-12)", async () => {
    const res = await request(app).delete(`/api/memberships/${bobMembershipId}`).set("Cookie", somchaiCookie);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MEMBERSHIP_LOCKED");
    expect(await prisma.membership.findUnique({ where: { id: bobMembershipId } })).not.toBeNull();
  });

  it("TEST-13-04 (AC-13-04): other Supervisor or unknown id -> 404", async () => {
    expect((await request(app).delete(`/api/memberships/${bobMembershipId}`).set("Cookie", annCookie)).status).toBe(404);
    expect((await request(app).delete("/api/memberships/nonexistent-membership-id").set("Cookie", supCookie)).status).toBe(404);
  });

  it("TEST-13-05 (AC-13-05): Student DELETE -> 403; anonymous DELETE -> 401", async () => {
    expect((await request(app).delete(`/api/memberships/${bobMembershipId}`).set("Cookie", aliceCookie)).status).toBe(403);
    expect((await request(app).delete(`/api/memberships/${bobMembershipId}`)).status).toBe(401);
  });

  it("TEST-13-06 (AC-13-06): removing the same Membership twice -> 204 then 404", async () => {
    const { membership } = await createUnlockedTeamWithStudent("twice");
    expect((await request(app).delete(`/api/memberships/${membership.id}`).set("Cookie", supCookie)).status).toBe(204);
    expect((await request(app).delete(`/api/memberships/${membership.id}`).set("Cookie", supCookie)).status).toBe(404);
  });

  it("TEST-13-07 (AC-13-07, TD-03 #84): first Submission racing removal of the submitter, x20 — exactly 200/409 or 404/204, never both, never 5xx (BR-12)", async () => {
    const outcomes: string[] = [];
    for (let i = 0; i < 20; i++) {
      const { projectId, teamId, membership, studentCookie } = await createUnlockedTeamWithStudent(`race${i}`);
      const ms = await request(app)
        .post(`/api/projects/${projectId}/milestones`)
        .set("Cookie", supCookie)
        .send({ name: `TD03 race ${i}`, description: "", deadline: new Date(Date.now() + 7 * 86_400_000).toISOString() });
      expect(ms.status).toBe(201);

      const [submit, remove] = await Promise.all([
        request(app)
          .put(`/api/milestones/${ms.body.milestone.id}/submission`)
          .set("Cookie", studentCookie)
          .send({ title: `race ${i}`, description: "", link: "https://example.com/td03" }),
        request(app).delete(`/api/memberships/${membership.id}`).set("Cookie", supCookie),
      ]);
      const pair = `${submit.status}/${remove.status}`;
      outcomes.push(pair);

      expect(["200/409", "404/204"]).toContain(pair);
      const submissions = await prisma.submission.count({ where: { teamId } });
      const stillMember = await prisma.membership.findUnique({ where: { id: membership.id } });
      if (pair === "200/409") {
        expect(submissions).toBe(1);
        expect(stillMember).not.toBeNull();
      } else {
        expect(submissions).toBe(0);
        expect(stillMember).toBeNull();
      }
    }
    console.log("TEST-13-07 outcomes (submit/remove):", outcomes.join(", "));
  }, 60_000);
});
