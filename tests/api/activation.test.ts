import { describe, it, expect, beforeAll, afterAll } from "vitest";
import bcrypt from "bcryptjs";
import request from "supertest";
import { UserStatus } from "@prisma/client";
import { inviteEnv, T, HOUR } from "../helpers/invite";

/** F-10 Student activation (FR-06, BR-09, BR-11, BR-12, BR-15, NFR-03) — docs/sprints/sprint-2/F-10-activation.md. Issue #64. */
describe("F-10 Activation API", () => {
  const env = inviteEnv();
  const { clock } = env;
  const PASSWORD = "Passw0rd!";

  beforeAll(async () => {
    await env.init();
  });
  afterAll(async () => {
    await env.prisma.$disconnect();
  });

  async function invited(label: string, email = env.email(label)) {
    clock.setTime(T);
    const { team, project } = await env.makeTeam(label);
    const res = await env.invite({ email, name: `Invitee ${label}`, teamId: team.id });
    expect(res.status).toBe(201);
    return { team, project, email, id: res.body.invitation.id as string, token: env.tokenOf(res) };
  }

  it("TEST-10-01/02 (AC-10-01, AC-10-02): activation creates an ACTIVE student, the Membership, and the user can log in and see the Project", async () => {
    const inv = await invited("ok");
    const res = await env.activate({ token: inv.token, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: inv.email, name: "Invitee ok", role: "STUDENT" });
    expect(res.body.teamId).toBe(inv.team.id);

    const user = await env.prisma.user.findUniqueOrThrow({ where: { email: inv.email }, include: { membership: true } });
    expect(user.status).toBe("ACTIVE");
    expect(user.passwordHash).not.toBe(PASSWORD);
    expect(await bcrypt.compare(PASSWORD, user.passwordHash!)).toBe(true);
    expect(user.membership?.teamId).toBe(inv.team.id);
    const row = await env.prisma.invitation.findUniqueOrThrow({ where: { id: inv.id } });
    expect(row.status).toBe("ACCEPTED");
    expect(row.acceptedAt?.toISOString()).toBe(T.toISOString());

    const login = await env.login(inv.email, PASSWORD);
    expect(login.status).toBe(200);
    const cookie = login.headers["set-cookie"][0];
    const me = await request(env.app).get("/api/me").set("Cookie", cookie);
    expect(me.body.teamId).toBe(inv.team.id);
    const projects = await request(env.app).get("/api/projects").set("Cookie", cookie);
    expect(projects.body.projects.map((p: { id: string }) => p.id)).toEqual([inv.project.id]);
  });

  it("TEST-10-03 (AC-10-03): a used token cannot be used again", async () => {
    const inv = await invited("twice");
    expect((await env.activate({ token: inv.token, password: PASSWORD })).status).toBe(200);
    const again = await env.activate({ token: inv.token, password: "Another#123" });
    expect(again.status).toBe(422);
    expect(again.body.error.code).toBe("INVITATION_INVALID");
    expect(await env.prisma.user.count({ where: { email: inv.email } })).toBe(1);
  });

  it("TEST-10-04 (AC-10-04): revoked and unknown tokens -> 422 INVITATION_INVALID", async () => {
    const inv = await invited("revoked");
    expect((await env.revoke(inv.id)).status).toBe(200);
    const r = await env.activate({ token: inv.token, password: PASSWORD });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("INVITATION_INVALID");

    const u = await env.activate({ token: "x".repeat(43), password: PASSWORD });
    expect(u.status).toBe(422);
    expect(u.body.error.code).toBe("INVITATION_INVALID");
    expect(await env.prisma.user.count({ where: { email: inv.email } })).toBe(0);
  });

  it("TEST-10-05 (AC-10-05): expiry boundary — accepted at expiresAt - 1 ms, rejected at expiresAt", async () => {
    const a = await invited("before-exp");
    const b = await invited("at-exp");
    clock.setTime(new Date(T.getTime() + 48 * HOUR - 1));
    expect((await env.activate({ token: a.token, password: PASSWORD })).status).toBe(200);
    clock.setTime(new Date(T.getTime() + 48 * HOUR));
    const res = await env.activate({ token: b.token, password: PASSWORD });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("INVITATION_INVALID");
    clock.setTime(T);
  });

  it("TEST-10-06 (AC-10-06): short password or missing token -> 422 VALIDATION; nothing changes", async () => {
    const inv = await invited("short");
    const short = await env.activate({ token: inv.token, password: "Abc123!" });
    expect(short.status).toBe(422);
    expect(short.body.error.code).toBe("VALIDATION");
    const none = await env.activate({ password: PASSWORD });
    expect(none.status).toBe(422);
    expect(none.body.error.code).toBe("VALIDATION");

    expect((await env.prisma.invitation.findUniqueOrThrow({ where: { id: inv.id } })).status).toBe("PENDING");
    expect(await env.prisma.user.count({ where: { email: inv.email } })).toBe(0);
  });

  it("TEST-10-07 (AC-10-07): two concurrent activations with one token -> exactly one succeeds", async () => {
    const inv = await invited("race");
    const results = await Promise.all([
      env.activate({ token: inv.token, password: PASSWORD }),
      env.activate({ token: inv.token, password: PASSWORD }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(await env.prisma.user.count({ where: { email: inv.email } })).toBe(1);
    expect(await env.prisma.membership.count({ where: { teamId: inv.team.id } })).toBe(1);
  });

  it("TEST-10-08 (AC-10-08): a pre-created INVITED account is upgraded in place and can then log in", async () => {
    const pre = await env.makeUser("preinvited", UserStatus.INVITED, false);
    expect((await env.login(pre.email, PASSWORD)).status).toBe(401);

    const inv = await invited("preinvited", pre.email);
    const res = await env.activate({ token: inv.token, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(pre.id);
    expect(await env.prisma.user.count({ where: { email: pre.email } })).toBe(1);
    const login = await env.login(pre.email, PASSWORD);
    expect(login.status).toBe(200);
    expect(login.body.id).toBe(pre.id);
  });

  it("TEST-10-09 (AC-10-09): Team got its first Submission after the invitation -> 409 MEMBERSHIP_LOCKED, invitation stays PENDING", async () => {
    const inv = await invited("lock-later");
    await env.lockTeam(inv.team.id, inv.project.id);
    const res = await env.activate({ token: inv.token, password: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MEMBERSHIP_LOCKED");
    expect(await env.prisma.user.count({ where: { email: inv.email } })).toBe(0);
    expect((await env.prisma.invitation.findUniqueOrThrow({ where: { id: inv.id } })).status).toBe("PENDING");
  });
});
