import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { graceEnv, HOUR, at } from "../helpers/grace";

/**
 * F-15 slice S2 (#80): BR-08 — a Milestone is locked once the Team has a Submission for it.
 * Contract: docs/sprints/sprint-3/F-15-milestone-edit-delete.md — TEST-15-03, TEST-15-08.
 * Clock fixed at T0 = 2026-12-01T00:00Z (before every deadline used here).
 */
describe("F-15 S2 — BR-08 milestone lock after the first Submission", () => {
  const g = graceEnv();
  beforeAll(g.init);

  const patch = (id: string, body: object) =>
    request(g.app).patch(`/api/milestones/${id}`).set("Cookie", g.cookies.supervisor).send(body);
  const del = (id: string) => request(g.app).delete(`/api/milestones/${id}`).set("Cookie", g.cookies.supervisor);

  it("TEST-15-03: after a Submission, edit and delete -> 409 MILESTONE_LOCKED; milestone unchanged (AC-15-03)", async () => {
    const { id } = await g.createMilestone("locked");
    expect((await g.put(id, g.cookies.alice)).status).toBe(200);
    const before = await g.prisma.milestone.findUnique({ where: { id } });

    const edit = await patch(id, { name: `F15 locked rename ${Date.now()}`, deadline: at(72 * HOUR).toISOString() });
    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe("MILESTONE_LOCKED");

    const remove = await del(id);
    expect(remove.status).toBe(409);
    expect(remove.body.error.code).toBe("MILESTONE_LOCKED");

    expect(await g.prisma.milestone.findUnique({ where: { id } })).toEqual(before);
    const detail = await g.getMilestone(id, g.cookies.supervisor);
    expect(detail.status).toBe(200);
    expect(detail.body.milestone.submission).not.toBeNull();
  });

  it("TEST-15-08: concurrent first submit vs delete, x10 — exactly {200, 409} or {204, 404}, never both, never 5xx (AC-15-08)", async () => {
    const outcomes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const { id } = await g.createMilestone(`race-${i}`);
      const [submit, remove] = await Promise.all([g.put(id, g.cookies.alice, `race ${i}`), del(id)]);
      const pair = `${submit.status}/${remove.status}`;
      outcomes.push(pair);

      expect(["200/409", "404/204"]).toContain(pair);
      const milestone = await g.prisma.milestone.findUnique({ where: { id } });
      const submission = await g.prisma.submission.findFirst({ where: { milestoneId: id } });
      if (pair === "200/409") {
        expect(milestone).not.toBeNull();
        expect(submission).not.toBeNull();
      } else {
        expect(milestone).toBeNull();
        expect(submission).toBeNull();
      }
    }
    console.log("TEST-15-08 outcomes (submit/delete):", outcomes.join(", "));
  });
});
