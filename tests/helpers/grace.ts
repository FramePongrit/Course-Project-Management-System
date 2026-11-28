import request from "supertest";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { DEMO_PASSWORD } from "./demo";

/**
 * Shared fixture for the CR-01 (Lab 7, #49) grace-period API tests.
 * Everything goes through HTTP (supertest + FixedClock): milestones are created with POST so the tests
 * also run against code that does not know the new column yet and fail on assertions, not on setup.
 *
 * Notation: D = deadline, G = grace in hours, C = cutoff = D + G.
 */
export const HOUR = 3_600_000;
export const T0 = "2026-12-01T00:00:00.000Z";
export const D = new Date("2026-12-02T00:00:00.000Z");
export const at = (offsetMs: number) => new Date(D.getTime() + offsetMs);
export const C24 = at(24 * HOUR);

export function graceEnv() {
  const prisma = new PrismaClient();
  const clock = new FixedClock(T0);
  const app = createApp({ prisma, clock });
  const cookies = { supervisor: "", alice: "", bob: "", charlie: "" };
  let projectId = "";

  async function login(email: string): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password: DEMO_PASSWORD });
    return res.headers["set-cookie"][0];
  }

  async function init() {
    cookies.supervisor = await login("prof.somchai@university.ac.th");
    cookies.alice = await login("alice@student.university.ac.th");
    cookies.bob = await login("bob@student.university.ac.th");
    cookies.charlie = await login("charlie@student.university.ac.th");
    const p = await prisma.project.findFirst({ where: { name: "Course Project Management System" } });
    projectId = p!.id;
  }

  /** Creates a milestone through the public API at clock T0 (deadline D is in the future). */
  async function createMilestone(label: string, grace?: unknown) {
    clock.setTime(T0);
    const body: Record<string, unknown> = {
      name: `CR01 ${label} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      description: "grace period test",
      deadline: D.toISOString(),
    };
    if (grace !== undefined) body.gracePeriodHours = grace;
    const res = await request(app)
      .post(`/api/projects/${projectId}/milestones`)
      .set("Cookie", cookies.supervisor)
      .send(body);
    return { res, name: body.name as string, id: res.body?.milestone?.id as string };
  }

  const submission = (n: string) => ({
    title: `Grace submission ${n}`,
    description: "CR-01 test",
    link: "https://example.com/cr01",
  });
  const put = (id: string, cookie: string, n = "1") =>
    request(app).put(`/api/milestones/${id}/submission`).set("Cookie", cookie).send(submission(n));
  const getMilestone = (id: string, cookie = cookies.alice) =>
    request(app).get(`/api/milestones/${id}`).set("Cookie", cookie);
  const getSubmission = (id: string, cookie = cookies.alice) =>
    request(app).get(`/api/milestones/${id}/submission`).set("Cookie", cookie);
  const getProgress = (cookie = cookies.alice) =>
    request(app).get(`/api/projects/${projectId}/progress`).set("Cookie", cookie);
  const getList = (cookie = cookies.supervisor) =>
    request(app).get(`/api/projects/${projectId}/milestones`).set("Cookie", cookie);

  return {
    prisma, clock, app, cookies, init, createMilestone, put, getMilestone, getSubmission, getProgress, getList,
    get projectId() { return projectId; },
  };
}
