import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-R2 Failure Handling (AC-R-03, TEST-R-03, NFR-08) & Derived-Status Guard (AC-07-06, TEST-07-06).
 * Issue #83 · Contracts: docs/sprints/sprint-3/F-R-hardening.md, docs/traceability.md §5.
 */
describe("F-R2 Failure handling (AC-R-03) & derived-status guard (AC-07-06)", () => {
  const prisma = new PrismaClient();
  const T0 = "2026-12-01T00:00:00.000Z";
  const clock = new FixedClock(T0);
  const app = createApp({ prisma, clock });
  const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let supCookie = "";
  let stuCookie = "";
  let projectId = "";

  async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    expect(res.status).toBe(200);
    return res.headers["set-cookie"][0];
  }

  function expectUniformJsonError(res: request.Response, expectedStatus: number, expectedCode: string) {
    expect(res.status).toBe(expectedStatus);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({
      error: {
        code: expectedCode,
        message: expect.any(String),
      },
    });
    expect(res.body.error.message.length).toBeGreaterThan(0);
    // Never leak HTML or stack traces in API error responses (AC-R-03)
    expect(res.text).not.toMatch(/<!DOCTYPE|<html/i);
    expect(res.text).not.toMatch(/\bat\s+\S+\s+\(/);
    expect(res.body.stack).toBeUndefined();
    expect(res.body.error.stack).toBeUndefined();
  }

  beforeAll(async () => {
    const sup = await prisma.user.create({
      data: {
        email: `fr2-sup-${uid()}@university.ac.th`,
        name: "FR2 Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    supCookie = await login(sup.email);

    const projRes = await request(app)
      .post("/api/projects")
      .set("Cookie", supCookie)
      .send({ name: `FR2 Proj ${uid()}`, description: "F-R2 test", teamName: `FR2 Team ${uid()}` });
    expect(projRes.status).toBe(201);
    projectId = projRes.body.project.id;
    const teamId = projRes.body.project.teamId;

    const stuEmail = `fr2-stu-${uid()}@student.university.ac.th`;
    const stu = await prisma.user.create({
      data: {
        email: stuEmail,
        name: "FR2 Student",
        role: Role.STUDENT,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    await prisma.membership.create({ data: { userId: stu.id, teamId } });
    stuCookie = await login(stuEmail);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("TEST-R-03a (AC-R-03, NFR-08): malformed JSON on write routes returns 422 VALIDATION JSON with no stack trace", async () => {
    const endpoints: Array<{ method: "post" | "patch" | "put"; path: string; cookie?: string }> = [
      { method: "post", path: "/api/auth/login" },
      { method: "post", path: "/api/teams", cookie: supCookie },
      { method: "post", path: "/api/projects", cookie: supCookie },
      { method: "post", path: `/api/projects/${projectId}/milestones`, cookie: supCookie },
      { method: "patch", path: "/api/milestones/nonexistent-id", cookie: supCookie },
    ];

    for (const ep of endpoints) {
      let req = request(app)[ep.method](ep.path).set("Content-Type", "application/json");
      if (ep.cookie) req = req.set("Cookie", ep.cookie);
      const res = await req.send("{malformed json");
      expectUniformJsonError(res, 422, "VALIDATION");
    }
  });

  it("TEST-R-03b (AC-R-03): unknown /api/* routes return 404 NOT_FOUND JSON across HTTP methods, never HTML", async () => {
    for (const method of ["get", "post", "patch", "delete"] as const) {
      const res = await request(app)[method]("/api/no-such-endpoint-fr2");
      expectUniformJsonError(res, 404, "NOT_FOUND");
    }
  });

  it("TEST-R-03c (AC-R-03): unhandled internal errors return 500 INTERNAL_ERROR JSON without leaking DB/stack details", async () => {
    const brokenPrisma = {
      user: {
        findUnique: async () => {
          throw new Error("SECRET_DB_CONNECTION_STRING_LEAK");
        },
      },
    } as unknown as PrismaClient;
    const brokenApp = createApp({ prisma: brokenPrisma, clock });

    const res = await request(brokenApp)
      .post("/api/auth/login")
      .send({ email: "prof.somchai@university.ac.th", password: DEMO_PASSWORD });

    expectUniformJsonError(res, 500, "INTERNAL_ERROR");
    expect(res.text).not.toContain("SECRET_DB_CONNECTION_STRING_LEAK");
  });

  it("TEST-07-06 (AC-07-06, FR-20, BR-16): status is always derived; status in request bodies is ignored and no status setter exists", async () => {
    // 1) POST milestone with forged status:"Completed" -> ignored, derived status is "Open"
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/milestones`)
      .set("Cookie", supCookie)
      .send({
        name: `Derived Status ${uid()}`,
        description: "AC-07-06 check",
        deadline: "2026-12-20T00:00:00.000Z",
        status: "Completed",
      });
    expect(createRes.status).toBe(201);
    const msId = createRes.body.milestone.id;
    const afterCreate = await request(app).get(`/api/milestones/${msId}`).set("Cookie", supCookie);
    expect(afterCreate.status).toBe(200);
    expect(afterCreate.body.milestone.status).toBe("Open");

    // 2) PATCH milestone with only { status: "Missed" } -> 422 VALIDATION (status is not an editable field)
    const patchOnlyStatus = await request(app)
      .patch(`/api/milestones/${msId}`)
      .set("Cookie", supCookie)
      .send({ status: "Missed" });
    expectUniformJsonError(patchOnlyStatus, 422, "VALIDATION");

    // 3) PATCH milestone with valid field + forged status:"Completed" -> status ignored, remains "Open"
    const patchWithStatus = await request(app)
      .patch(`/api/milestones/${msId}`)
      .set("Cookie", supCookie)
      .send({ description: "Updated desc", status: "Completed" });
    expect(patchWithStatus.status).toBe(200);
    expect(patchWithStatus.body.milestone.status).toBe("Open");

    // 4) PUT submission with forged status:"Completed" -> ignored, derived status is "Submitted"
    const putSub = await request(app)
      .put(`/api/milestones/${msId}/submission`)
      .set("Cookie", stuCookie)
      .send({
        title: "Work",
        description: "",
        link: "https://example.com/ac-07-06",
        status: "Completed",
      });
    expect(putSub.status).toBe(200);

    const detail = await request(app).get(`/api/milestones/${msId}`).set("Cookie", supCookie);
    expect(detail.status).toBe(200);
    expect(detail.body.milestone.status).toBe("Submitted");

    // 5) No direct status-setter endpoint exists
    const directSet = await request(app)
      .patch(`/api/milestones/${msId}/status`)
      .set("Cookie", supCookie)
      .send({ status: "Completed" });
    expectUniformJsonError(directSet, 404, "NOT_FOUND");
  });
});
