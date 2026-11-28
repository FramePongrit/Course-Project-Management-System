import { describe, it, expect, beforeAll, afterAll } from "vitest";
import crypto from "crypto";
import request from "supertest";
import { UserStatus } from "@prisma/client";
import { inviteEnv, T, HOUR } from "../helpers/invite";

/** F-09 Supervisor Invitation (FR-04, FR-05, BR-09..BR-12) — docs/sprints/sprint-2/F-09-invitation.md. Issue #64. */
describe("F-09 Invitation API", () => {
  const env = inviteEnv();
  const { clock, cookies } = env;

  beforeAll(async () => {
    await env.init();
  });
  afterAll(async () => {
    await env.prisma.$disconnect();
  });

  it("TEST-09-01 (AC-09-01): Supervisor invites a university email to an own Team; only the token hash is stored", async () => {
    clock.setTime(T);
    const { team } = await env.makeTeam("create");
    const email = env.email("new");

    const res = await env.invite({ email: email.toUpperCase(), name: "  New Student ", teamId: team.id });
    expect(res.status).toBe(201);
    expect(res.body.invitation).toMatchObject({
      email,
      name: "New Student",
      teamId: team.id,
      teamName: team.name,
      status: "PENDING",
      expiresAt: new Date(T.getTime() + 48 * HOUR).toISOString(),
    });
    expect(res.body.activationPath).toMatch(/^\/activate\?token=[A-Za-z0-9_-]{20,}$/);

    const token = env.tokenOf(res);
    const row = await env.prisma.invitation.findUniqueOrThrow({ where: { id: res.body.invitation.id } });
    expect(row.tokenHash).toBe(crypto.createHash("sha256").update(token).digest("hex"));
    expect(JSON.stringify(row)).not.toContain(token);
    expect(row.createdById).toBe(env.supId);
  });

  it("TEST-09-02 (AC-09-02): non-university or look-alike domain -> 422 EMAIL_DOMAIN, nothing persisted", async () => {
    const { team } = await env.makeTeam("domain");
    for (const email of ["someone@gmail.com", "x@student.university.ac.th.evil.com", "x@evil-student.university.ac.th"]) {
      const res = await env.invite({ email, name: "X", teamId: team.id });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("EMAIL_DOMAIN");
    }
    expect(await env.prisma.invitation.count({ where: { teamId: team.id } })).toBe(0);
  });

  it("TEST-09-03 (AC-09-03): a student who already has a Membership -> 409 ALREADY_IN_TEAM", async () => {
    const { team } = await env.makeTeam("member");
    const res = await env.invite({ email: "alice@student.university.ac.th", name: "Alice", teamId: team.id });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("ALREADY_IN_TEAM");
  });

  it("TEST-09-04 (AC-09-04): an ACTIVE account without a Team, or a Supervisor -> 409 ACCOUNT_EXISTS", async () => {
    const { team } = await env.makeTeam("active");
    const active = await env.makeUser("active", UserStatus.ACTIVE);
    const a = await env.invite({ email: active.email, name: "Active", teamId: team.id });
    expect(a.status).toBe(409);
    expect(a.body.error.code).toBe("ACCOUNT_EXISTS");

    const s = await env.invite({ email: "dr.ann@university.ac.th", name: "Ann", teamId: team.id });
    expect(s.status).toBe(409);
    expect(s.body.error.code).toBe("ACCOUNT_EXISTS");
  });

  it("TEST-09-05 (AC-09-05): a Team that already has a Submission is locked -> 409 MEMBERSHIP_LOCKED", async () => {
    const { team, project } = await env.makeTeam("locked");
    await env.lockTeam(team.id, project.id);
    const res = await env.invite({ email: env.email("late"), name: "Late", teamId: team.id });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MEMBERSHIP_LOCKED");
  });

  it("TEST-09-06 (AC-09-06): re-inviting the same email revokes the earlier invitation and its token", async () => {
    clock.setTime(T);
    const { team } = await env.makeTeam("replace");
    const email = env.email("again");
    const first = await env.invite({ email, name: "Again", teamId: team.id });
    const second = await env.invite({ email, name: "Again", teamId: team.id });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const old = await env.prisma.invitation.findUniqueOrThrow({ where: { id: first.body.invitation.id } });
    expect(old.status).toBe("REVOKED");
    const act = await env.activate({ token: env.tokenOf(first), password: "Passw0rd!" });
    expect(act.status).toBe(422);
    expect(act.body.error.code).toBe("INVITATION_INVALID");
  });

  it("TEST-09-06b (AC-09-06b, PR #70 review): re-inviting after the earlier invitation expired keeps it EXPIRED in the audit log", async () => {
    clock.setTime(T);
    const { team } = await env.makeTeam("reinvite-expired");
    const email = env.email("reexp");
    const first = await env.invite({ email, name: "Re", teamId: team.id });
    expect(first.status).toBe(201);

    clock.setTime(new Date(T.getTime() + 48 * HOUR));
    const second = await env.invite({ email, name: "Re", teamId: team.id });
    expect(second.status).toBe(201);

    const listed = (await env.list(cookies.sup, team.id)).body.invitations as { id: string; status: string }[];
    const byId = Object.fromEntries(listed.map((i) => [i.id, i.status]));
    expect(byId[first.body.invitation.id]).toBe("EXPIRED");
    expect(byId[second.body.invitation.id]).toBe("PENDING");
    const old = await env.prisma.invitation.findUniqueOrThrow({ where: { id: first.body.invitation.id } });
    expect(old.revokedAt).toBeNull();
    clock.setTime(T);
  });

  it("TEST-09-07 (AC-09-07): revoke a pending invitation; revoking again -> 409 INVITATION_NOT_PENDING", async () => {
    clock.setTime(T);
    const { team } = await env.makeTeam("revoke");
    const inv = await env.invite({ email: env.email("rv"), name: "Rv", teamId: team.id });
    const r1 = await env.revoke(inv.body.invitation.id);
    expect(r1.status).toBe(200);
    expect(r1.body.invitation.status).toBe("REVOKED");
    const r2 = await env.revoke(inv.body.invitation.id);
    expect(r2.status).toBe(409);
    expect(r2.body.error.code).toBe("INVITATION_NOT_PENDING");
  });

  it("TEST-09-08 (AC-09-08): after 48 h an unused invitation lists as EXPIRED and cannot be revoked", async () => {
    clock.setTime(T);
    const { team } = await env.makeTeam("expire");
    const inv = await env.invite({ email: env.email("exp"), name: "Exp", teamId: team.id });

    clock.setTime(new Date(T.getTime() + 48 * HOUR - 1));
    let listed = (await env.list(cookies.sup, team.id)).body.invitations;
    expect(listed[0].status).toBe("PENDING");

    clock.setTime(new Date(T.getTime() + 48 * HOUR));
    const res = await env.list(cookies.sup, team.id);
    expect(res.status).toBe(200);
    listed = res.body.invitations;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id: inv.body.invitation.id, status: "EXPIRED" });
    expect(listed[0]).not.toHaveProperty("tokenHash");

    const r = await env.revoke(inv.body.invitation.id);
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("INVITATION_NOT_PENDING");
    clock.setTime(T);
  });

  it("TEST-09-09 (AC-09-09): student 403; other supervisor 404; anonymous 401", async () => {
    clock.setTime(T);
    const { team } = await env.makeTeam("perm");
    const inv = await env.invite({ email: env.email("perm"), name: "Perm", teamId: team.id });
    const body = { email: env.email("perm2"), name: "P", teamId: team.id };

    expect((await env.invite(body, cookies.alice)).status).toBe(403);
    expect((await env.list(cookies.alice)).status).toBe(403);
    expect((await env.revoke(inv.body.invitation.id, cookies.alice)).status).toBe(403);

    expect((await env.invite(body, cookies.ann)).status).toBe(404);
    expect((await env.revoke(inv.body.invitation.id, cookies.ann)).status).toBe(404);
    expect((await env.list(cookies.ann, team.id)).status).toBe(404);
    const annList = (await env.list(cookies.ann)).body.invitations as { id: string }[];
    expect(annList.map((i) => i.id)).not.toContain(inv.body.invitation.id);

    expect((await request(env.app).post("/api/invitations").send(body)).status).toBe(401);
    expect((await request(env.app).get("/api/invitations")).status).toBe(401);
    expect((await request(env.app).delete(`/api/invitations/${inv.body.invitation.id}`)).status).toBe(401);
  });

  it("TEST-09-10 (AC-09-10): invalid body -> 422 VALIDATION, nothing persisted", async () => {
    const { team } = await env.makeTeam("invalid");
    for (const body of [{}, { email: "not-an-email", name: "X", teamId: team.id }, { email: env.email("noname"), name: "   ", teamId: team.id }]) {
      const res = await env.invite(body);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION");
    }
    expect(await env.prisma.invitation.count({ where: { teamId: team.id } })).toBe(0);
  });
});
