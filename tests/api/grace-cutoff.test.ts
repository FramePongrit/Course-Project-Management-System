import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { graceEnv, at, HOUR } from "../helpers/grace";

/** CR-01 slice S2 (#51): the submission cutoff is deadline + grace (BR-01 revised); BR-20 and access preserved. */
describe("CR-01 S2 — cutoff accepts submissions during the grace window (BR-01 rev)", () => {
  const g = graceEnv();
  beforeAll(g.init);

  it("TEST-05-13: save at C-1ms is accepted, save at C is rejected 422 CUTOFF_PASSED and changes nothing (AC-05-03 revised)", async () => {
    const { id } = await g.createMilestone("cutoff-edge", 24);

    g.clock.setTime(at(24 * HOUR - 1));
    const ok = await g.put(id, g.cookies.alice, "last-ms");
    expect(ok.status).toBe(200);

    g.clock.setTime(at(24 * HOUR)); // exactly the cutoff
    const rejected = await g.put(id, g.cookies.alice, "too-late");
    expect(rejected.status).toBe(422);
    expect(rejected.body.error.code).toBe("CUTOFF_PASSED");

    const stored = await g.prisma.submission.findFirst({ where: { milestoneId: id } });
    expect(stored!.title).toBe("Grace submission last-ms");
  });

  it("TEST-05-13b: grace 0 behaves exactly like the old rule - rejected at the deadline (regression guard)", async () => {
    const { id } = await g.createMilestone("grace-zero", 0);
    g.clock.setTime(at(-1));
    expect((await g.put(id, g.cookies.alice)).status).toBe(200);
    g.clock.setTime(at(0));
    const rejected = await g.put(id, g.cookies.alice, "2");
    expect(rejected.status).toBe(422);
    expect(rejected.body.error.code).toBe("CUTOFF_PASSED");
  });

  it("TEST-05-14: Feedback recorded inside the grace window freezes the Submission (BR-20, AC-05-13)", async () => {
    const { id } = await g.createMilestone("freeze-in-grace", 24);
    g.clock.setTime(at(-1));
    expect((await g.put(id, g.cookies.alice, "before")).status).toBe(200);

    g.clock.setTime(at(HOUR)); // inside grace
    const fb = await request(g.app)
      .post(`/api/milestones/${id}/feedback`)
      .set("Cookie", g.cookies.supervisor)
      .send({ text: "Feedback during the grace window" });
    expect(fb.status).toBe(201);

    g.clock.setTime(at(2 * HOUR)); // still before the cutoff
    const overwrite = await g.put(id, g.cookies.alice, "after-feedback");
    expect(overwrite.status).toBe(409);
    expect(overwrite.body.error.code).toBe("FEEDBACK_RECORDED");
    const stored = await g.prisma.submission.findFirst({ where: { milestoneId: id } });
    expect(stored!.title).toBe("Grace submission before");
  });

  it("TEST-05-15: access is unchanged inside the grace window - supervisor 403, other team 404 (AC-05-06, AC-05-07)", async () => {
    const { id } = await g.createMilestone("access-in-grace", 24);
    g.clock.setTime(at(HOUR));
    expect((await g.put(id, g.cookies.supervisor)).status).toBe(403);
    expect((await g.put(id, g.cookies.charlie)).status).toBe(404);
    expect((await g.getMilestone(id, g.cookies.charlie)).status).toBe(404);
  });
});
