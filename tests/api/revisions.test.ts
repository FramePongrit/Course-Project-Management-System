import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { graceEnv, D, at, T0 } from "../helpers/grace";
import { DEMO_PASSWORD } from "../helpers/demo";

/**
 * F-14 Submission revisions (FR-17, BR-18 extended, BR-07, BR-22) — contract
 * docs/sprints/sprint-2/F-14-submission-revisions.md (TEST-14-01..08). Issue #63.
 */
describe("F-14 Submission revisions API", () => {
  const env = graceEnv();
  const { app, clock, cookies } = env;
  let aliceId = "";
  let bobId = "";
  let annCookie = "";

  const revisions = (id: string, cookie = cookies.alice) =>
    request(app).get(`/api/milestones/${id}/revisions`).set("Cookie", cookie);

  beforeAll(async () => {
    await env.init();
    aliceId = (await request(app).get("/api/me").set("Cookie", cookies.alice)).body.id;
    bobId = (await request(app).get("/api/me").set("Cookie", cookies.bob)).body.id;
    const ann = await request(app)
      .post("/api/auth/login")
      .send({ email: "dr.ann@university.ac.th", password: DEMO_PASSWORD });
    annCookie = ann.headers["set-cookie"][0];
  });

  afterAll(async () => {
    await env.prisma.$disconnect();
  });

  it("TEST-14-01/02 (AC-14-01, AC-14-02): each accepted save appends an immutable numbered revision; newest is current", async () => {
    const { id } = await env.createMilestone("rev-basic");
    clock.setTime(T0);

    const first = await env.put(id, cookies.alice, "one");
    expect(first.status).toBe(200);
    expect(first.body.submission.currentRevisionNumber).toBe(1);

    let res = await revisions(id);
    expect(res.status).toBe(200);
    expect(res.body.revisions).toHaveLength(1);
    expect(res.body.revisions[0]).toMatchObject({
      revisionNumber: 1,
      title: "Grace submission one",
      link: "https://example.com/cr01",
      authoredById: aliceId,
      current: true,
      late: false,
    });
    const rev1 = res.body.revisions[0];

    clock.setTime(at(-3_600_000));
    const second = await env.put(id, cookies.bob, "two");
    expect(second.status).toBe(200);
    expect(second.body.submission.currentRevisionNumber).toBe(2);

    res = await revisions(id);
    expect(res.body.revisions.map((r: { revisionNumber: number }) => r.revisionNumber)).toEqual([2, 1]);
    expect(res.body.revisions[0]).toMatchObject({ title: "Grace submission two", authoredById: bobId, current: true });
    expect(res.body.revisions[1]).toEqual({ ...rev1, current: false });

    const sub = await env.getSubmission(id);
    expect(sub.body.submission.currentRevisionNumber).toBe(2);
    expect(sub.body.submission.title).toBe("Grace submission two");
  });

  it("TEST-14-03 (AC-14-03): rejected saves create no revision (validation, cutoff, frozen by Feedback)", async () => {
    const { id } = await env.createMilestone("rev-rejected");
    clock.setTime(T0);
    expect((await env.put(id, cookies.alice, "ok")).status).toBe(200);

    const bad = await request(app)
      .put(`/api/milestones/${id}/submission`)
      .set("Cookie", cookies.alice)
      .send({ title: "x", description: "", link: "not-a-url" });
    expect(bad.status).toBe(422);
    expect((await revisions(id)).body.revisions).toHaveLength(1);

    clock.setTime(D);
    const late = await env.put(id, cookies.alice, "too late");
    expect(late.status).toBe(422);
    expect(late.body.error.code).toBe("CUTOFF_PASSED");
    expect((await revisions(id)).body.revisions).toHaveLength(1);

    const { id: id2 } = await env.createMilestone("rev-frozen");
    clock.setTime(T0);
    expect((await env.put(id2, cookies.alice, "a")).status).toBe(200);
    const fb = await request(app)
      .post(`/api/milestones/${id2}/feedback`)
      .set("Cookie", cookies.supervisor)
      .send({ text: "Reviewed" });
    expect(fb.status).toBe(201);
    const frozen = await env.put(id2, cookies.alice, "b");
    expect(frozen.status).toBe(409);
    expect((await revisions(id2)).body.revisions).toHaveLength(1);
  });

  it("TEST-14-04 (AC-14-04): concurrent first-submits leave one Submission and revisions #1 and #2", async () => {
    const { id } = await env.createMilestone("rev-concurrent");
    clock.setTime(T0);
    const [a, b] = await Promise.all([env.put(id, cookies.alice, "A"), env.put(id, cookies.bob, "B")]);
    expect([a.status, b.status]).toEqual([200, 200]);

    const rows = await env.prisma.submission.count({ where: { milestoneId: id } });
    expect(rows).toBe(1);
    const res = await revisions(id);
    const numbers = res.body.revisions.map((r: { revisionNumber: number }) => r.revisionNumber).sort();
    expect(numbers).toEqual([1, 2]);
    // The current revision holds the same content as the Submission row (no interleaving).
    const sub = await env.getSubmission(id);
    expect(res.body.revisions[0].title).toBe(sub.body.submission.title);
  });

  it("TEST-14-05 (AC-14-05): Feedback is linked to the current revision (BR-18)", async () => {
    const { id } = await env.createMilestone("rev-feedback");
    clock.setTime(T0);
    await env.put(id, cookies.alice, "1");
    await env.put(id, cookies.bob, "2");

    const fb = await request(app)
      .post(`/api/milestones/${id}/feedback`)
      .set("Cookie", cookies.supervisor)
      .send({ text: "Good second revision" });
    expect(fb.status).toBe(201);
    expect(fb.body.feedback.revisionNumber).toBe(2);

    const get = await request(app).get(`/api/milestones/${id}/feedback`).set("Cookie", cookies.alice);
    expect(get.body.feedback.revisionNumber).toBe(2);
  });

  it("TEST-14-05b (AC-14-05, PR #69 review): Feedback racing a save is linked to the revision that ends up current", async () => {
    // Supervisor records Feedback while a Student saves. Whichever wins, the Feedback must reference the
    // Submission's final current revision (BR-18), and a save that loses to the Feedback is rejected (BR-20).
    for (let i = 0; i < 15; i++) {
      const { id } = await env.createMilestone(`rev-race-${i}`);
      clock.setTime(T0);
      expect((await env.put(id, cookies.alice, `base${i}`)).status).toBe(200);

      const [save, fb] = await Promise.all([
        env.put(id, cookies.bob, `race${i}`),
        request(app).post(`/api/milestones/${id}/feedback`).set("Cookie", cookies.supervisor).send({ text: `race ${i}` }),
      ]);
      expect(fb.status).toBe(201);
      expect([200, 409]).toContain(save.status);

      const sub = await env.getSubmission(id);
      expect(fb.body.feedback.revisionNumber).toBe(sub.body.submission.currentRevisionNumber);
    }
    // 15 race rounds take ~2 s alone but approached the 5 s default under the full parallel suite
    // (one run timed out at 5022 ms during the Sprint 2 release regression). Assertions unchanged.
  }, 30_000);

  it("TEST-14-06 (AC-14-06): history access — assigned supervisor 200, other team 404, other supervisor 404, anonymous 401", async () => {
    const { id } = await env.createMilestone("rev-access");
    clock.setTime(T0);
    await env.put(id, cookies.alice, "x");

    const sup = await revisions(id, cookies.supervisor);
    expect(sup.status).toBe(200);
    expect(sup.body.revisions).toHaveLength(1);
    expect((await revisions(id, cookies.charlie)).status).toBe(404);
    expect((await revisions(id, annCookie)).status).toBe(404);
    expect((await request(app).get(`/api/milestones/${id}/revisions`)).status).toBe(401);
  });

  it("TEST-14-07 (AC-14-07): revisions cannot be modified or deleted (no route)", async () => {
    const { id } = await env.createMilestone("rev-immutable");
    clock.setTime(T0);
    await env.put(id, cookies.alice, "keep");

    const put = await request(app)
      .put(`/api/milestones/${id}/revisions/1`)
      .set("Cookie", cookies.alice)
      .send({ title: "changed" });
    const del = await request(app).delete(`/api/milestones/${id}/revisions/1`).set("Cookie", cookies.alice);
    expect(put.status).toBe(404);
    expect(del.status).toBe(404);
    const res = await revisions(id);
    expect(res.body.revisions).toHaveLength(1);
    expect(res.body.revisions[0].title).toBe("Grace submission keep");
  });

  it("TEST-14-08 (AC-14-08): a revision saved inside the grace window is Late; earlier ones are not", async () => {
    const { id } = await env.createMilestone("rev-late", 24);
    clock.setTime(at(-1));
    expect((await env.put(id, cookies.alice, "before")).status).toBe(200);
    clock.setTime(D);
    expect((await env.put(id, cookies.alice, "after")).status).toBe(200);

    const res = await revisions(id);
    expect(res.body.revisions.map((r: { late: boolean }) => r.late)).toEqual([true, false]);
  });
});
