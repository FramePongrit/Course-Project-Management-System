import request from "supertest";
import bcrypt from "bcryptjs";
import { PrismaClient, Role, UserStatus } from "@prisma/client";
import { createApp } from "../../src/app";
import { FixedClock } from "../../src/lib/clock";
import { DEMO_PASSWORD } from "./demo";

/**
 * Shared fixture for F-09 (invitations) and F-10 (activation) API tests — Issue #64.
 * Every Team/User/email is unique per call (Date.now + random) because the test DB is not reset.
 * Teams belong to a Supervisor created for this run (not the seeded Prof. Somchai), so Sprint-1 tests that
 * rely on the seeded supervisor's single Project (e.g. TEST-FR-10) are not affected.
 */
export const HOUR = 3_600_000;
export const T = new Date("2026-12-05T03:00:00.000Z");
export const DOMAIN = "student.university.ac.th";

export function inviteEnv() {
  const prisma = new PrismaClient();
  const clock = new FixedClock(T);
  const app = createApp({ prisma, clock });
  const cookies = { sup: "", ann: "", alice: "" };
  let supId = "";
  let annId = "";

  const uid = () => `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const email = (label: string) => `inv-${label}-${uid()}@${DOMAIN}`;

  async function login(emailAddr: string, password = DEMO_PASSWORD) {
    return request(app).post("/api/auth/login").send({ email: emailAddr, password });
  }

  async function init() {
    const sup = await prisma.user.create({
      data: {
        email: `inv-sup-${uid()}@university.ac.th`,
        name: "Invitation Test Supervisor",
        role: Role.SUPERVISOR,
        status: UserStatus.ACTIVE,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      },
    });
    supId = sup.id;
    cookies.sup = (await login(sup.email)).headers["set-cookie"][0];
    cookies.ann = (await login("dr.ann@university.ac.th")).headers["set-cookie"][0];
    cookies.alice = (await login("alice@student.university.ac.th")).headers["set-cookie"][0];
    annId = (await prisma.user.findUniqueOrThrow({ where: { email: "dr.ann@university.ac.th" } })).id;
  }

  /** A Team (with a Project) owned by this run's Supervisor, or by Dr. Ann when `owner` is "ann". */
  async function makeTeam(label: string, owner: "sup" | "ann" = "sup") {
    const team = await prisma.team.create({
      data: { name: `INV ${label} ${uid()}`, supervisorId: owner === "sup" ? supId : annId },
    });
    const project = await prisma.project.create({
      data: { name: `INV project ${label} ${uid()}`, description: "F-09/F-10 test", teamId: team.id },
    });
    return { team, project };
  }

  /** Gives the Team its first Submission (BR-12 lock), authored by a throwaway member. */
  async function lockTeam(teamId: string, projectId: string) {
    const author = await prisma.user.create({
      data: { email: email("author"), name: "Lock Author", role: Role.STUDENT, status: UserStatus.ACTIVE },
    });
    const milestone = await prisma.milestone.create({
      data: { projectId, name: `lock ${uid()}`, description: "", deadline: new Date(T.getTime() + 240 * HOUR), createdById: supId },
    });
    await prisma.submission.create({
      data: {
        milestoneId: milestone.id, teamId, title: "lock", description: "", link: "https://example.com/lock",
        firstSubmittedById: author.id, lastUpdatedById: author.id,
      },
    });
  }

  async function makeUser(label: string, status: UserStatus, withPassword = true) {
    return prisma.user.create({
      data: {
        email: email(label),
        name: `User ${label}`,
        role: Role.STUDENT,
        status,
        passwordHash: withPassword ? await bcrypt.hash("Existing#123", 10) : null,
      },
    });
  }

  const invite = (body: Record<string, unknown>, cookie = cookies.sup) =>
    request(app).post("/api/invitations").set("Cookie", cookie).send(body);
  const list = (cookie = cookies.sup, teamId?: string) =>
    request(app).get(`/api/invitations${teamId ? `?teamId=${teamId}` : ""}`).set("Cookie", cookie);
  const revoke = (id: string, cookie = cookies.sup) =>
    request(app).delete(`/api/invitations/${id}`).set("Cookie", cookie);
  const activate = (body: Record<string, unknown>) => request(app).post("/api/activate").send(body);
  const tokenOf = (res: { body: { activationPath?: string } }) =>
    new URL(res.body.activationPath ?? "", "http://x").searchParams.get("token") ?? "";

  return {
    prisma, clock, app, cookies, init, email, makeTeam, lockTeam, makeUser, invite, list, revoke, activate, tokenOf, login,
    get supId() { return supId; },
  };
}
