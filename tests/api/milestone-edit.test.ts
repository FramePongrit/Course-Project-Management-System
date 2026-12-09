import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { graceEnv, D, HOUR, at } from "../helpers/grace";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-15 slice S1 (#80): Supervisor edits / deletes an unlocked Milestone (FR-13, FR-14; BR-03, BR-04, BR-21).
 * Contract: docs/sprints/sprint-3/F-15-milestone-edit-delete.md — TEST-15-01, 02, 04, 05, 06, 07.
 * The BR-08 lock (TEST-15-03, 15-08) is slice S2 in milestone-lock.test.ts.
 * Clock is fixed at T0 = 2026-12-01T00:00Z; milestones are created with deadline D = 2026-12-02T00:00Z.
 */
describe("F-15 S1 — Milestone edit/delete (FR-13, FR-14)", () => {
  const g = graceEnv();
  let annCookie = "";

  const patch = (id: string, body: unknown, cookie: string | null = g.cookies.supervisor) => {
    const r = request(g.app).patch(`/api/milestones/${id}`);
    return (cookie ? r.set("Cookie", cookie) : r).send(body as object);
  };
  const del = (id: string, cookie: string | null = g.cookies.supervisor) => {
    const r = request(g.app).delete(`/api/milestones/${id}`);
    return cookie ? r.set("Cookie", cookie) : r;
  };

  beforeAll(async () => {
    await g.init();
    const res = await request(g.app)
      .post("/api/auth/login")
      .send({ email: "dr.ann@university.ac.th", password: DEMO_PASSWORD });
    annCookie = res.headers["set-cookie"][0];
  });

  it("TEST-15-01: Supervisor edits name + deadline of an unlocked milestone -> 200; persisted; GET shows new values and cutoff (AC-15-01)", async () => {
    const { id } = await g.createMilestone("edit");
    const newName = `F15 renamed ${Date.now()}`;
    const newDeadline = at(72 * HOUR); // 2026-12-05T00:00Z, still in the future at T0

    const res = await patch(id, { name: `  ${newName}  `, deadline: newDeadline.toISOString() });
    expect(res.status).toBe(200);
    expect(res.body.milestone.id).toBe(id);
    expect(res.body.milestone.name).toBe(newName);
    expect(res.body.milestone.deadline).toBe(newDeadline.toISOString());

    const detail = await g.getMilestone(id, g.cookies.supervisor);
    expect(detail.status).toBe(200);
    expect(detail.body.milestone.name).toBe(newName);
    expect(detail.body.milestone.deadline).toBe(newDeadline.toISOString());
    expect(detail.body.milestone.submissionCutoff).toBe(newDeadline.toISOString());
    expect(detail.body.milestone.status).toBe("Open");
    expect(detail.body.milestone.description).toBe("grace period test"); // untouched field kept

    const row = await g.prisma.milestone.findUnique({ where: { id } });
    expect(row!.name).toBe(newName);
  });

  it("TEST-15-02: Supervisor deletes an unlocked milestone -> 204; GET -> 404; absent from progress and board (AC-15-02)", async () => {
    const { id } = await g.createMilestone("delete");

    const res = await del(id);
    expect(res.status).toBe(204);

    expect((await g.getMilestone(id, g.cookies.supervisor)).status).toBe(404);
    expect(await g.prisma.milestone.findUnique({ where: { id } })).toBeNull();

    const progress = await g.getProgress(g.cookies.supervisor);
    expect(progress.body.milestones.some((m: { id: string }) => m.id === id)).toBe(false);
    const board = await request(g.app).get("/api/board").set("Cookie", g.cookies.supervisor);
    expect(board.status).toBe(200);
    expect(board.body.rows.some((r: { milestoneId: string }) => r.milestoneId === id)).toBe(false);
  });

  it.each([
    ["deadline in the past (BR-03)", { deadline: at(-48 * HOUR).toISOString() }],
    ["grace 73 (BR-21)", { gracePeriodHours: 73 }],
    ["blank name", { name: "   " }],
    ["empty body", {}],
  ])("TEST-15-04: invalid edit (%s) -> 422 VALIDATION; milestone unchanged (AC-15-04)", async (_label, body) => {
    const { id } = await g.createMilestone("invalid");
    const before = await g.prisma.milestone.findUnique({ where: { id } });

    const res = await patch(id, body);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION");

    const after = await g.prisma.milestone.findUnique({ where: { id } });
    expect(after).toEqual(before);
  });

  it("TEST-15-05: renaming to another milestone's name in the same project -> 409 CONFLICT (AC-15-05, BR-04)", async () => {
    const a = await g.createMilestone("dup-a");
    const b = await g.createMilestone("dup-b");

    const res = await patch(b.id, { name: a.name });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
    expect((await g.prisma.milestone.findUnique({ where: { id: b.id } }))!.name).toBe(b.name);

    // keeping its own name is not a conflict
    expect((await patch(b.id, { name: b.name })).status).toBe(200);
  });

  it("TEST-15-06: editing grace 0 -> 24 on an Open milestone moves the cutoff to deadline + 24 h (AC-15-06)", async () => {
    const { id } = await g.createMilestone("grace", 0);

    const res = await patch(id, { gracePeriodHours: 24 });
    expect(res.status).toBe(200);
    expect(res.body.milestone.gracePeriodHours).toBe(24);

    const detail = await g.getMilestone(id, g.cookies.supervisor);
    expect(detail.body.milestone.gracePeriodHours).toBe(24);
    expect(detail.body.milestone.submissionCutoff).toBe(new Date(D.getTime() + 24 * HOUR).toISOString());
    expect(detail.body.milestone.deadline).toBe(D.toISOString());
  });

  it("TEST-15-07: Student -> 403, other Supervisor -> 404, anonymous -> 401 for edit and delete; nothing changes (AC-15-07)", async () => {
    const { id, name } = await g.createMilestone("authz");

    const studentPatch = await patch(id, { name: "hijack" }, g.cookies.alice);
    expect(studentPatch.status).toBe(403);
    expect(studentPatch.body.error.code).toBe("FORBIDDEN");
    const studentDelete = await del(id, g.cookies.alice);
    expect(studentDelete.status).toBe(403);
    expect(studentDelete.body.error.code).toBe("FORBIDDEN");

    expect((await patch(id, { name: "hijack" }, annCookie)).status).toBe(404);
    expect((await del(id, annCookie)).status).toBe(404);

    expect((await patch(id, { name: "hijack" }, null)).status).toBe(401);
    expect((await del(id, null)).status).toBe(401);

    const row = await g.prisma.milestone.findUnique({ where: { id } });
    expect(row!.name).toBe(name);
  });
});
