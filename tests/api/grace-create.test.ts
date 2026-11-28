import { describe, it, expect, beforeAll } from "vitest";
import { graceEnv, C24, D } from "../helpers/grace";

/** CR-01 slice S1 (#51): store and expose gracePeriodHours / submissionCutoff (BR-21; AC-04-07..09). */
describe("CR-01 S1 — grace period field (BR-21)", () => {
  const g = graceEnv();
  beforeAll(g.init);

  it("TEST-04-07: milestone created with gracePeriodHours 24 exposes it and submissionCutoff = deadline + 24 h (AC-04-07)", async () => {
    const { res, id } = await g.createMilestone("create-24", 24);
    expect(res.status).toBe(201);
    expect(res.body.milestone.gracePeriodHours).toBe(24);
    expect(res.body.milestone.submissionCutoff).toBe(C24.toISOString());

    const detail = await g.getMilestone(id, g.cookies.supervisor);
    expect(detail.status).toBe(200);
    expect(detail.body.milestone.gracePeriodHours).toBe(24);
    expect(detail.body.milestone.submissionCutoff).toBe(C24.toISOString());

    // the same fields are returned by the list and progress views (F-08)
    const inList = (await g.getList()).body.milestones.find((m: { id: string }) => m.id === id);
    expect(inList.gracePeriodHours).toBe(24);
    expect(inList.submissionCutoff).toBe(C24.toISOString());
    const inProgress = (await g.getProgress(g.cookies.supervisor)).body.milestones.find((m: { id: string }) => m.id === id);
    expect(inProgress.gracePeriodHours).toBe(24);
    expect(inProgress.submissionCutoff).toBe(C24.toISOString());
  });

  it("TEST-04-08: gracePeriodHours omitted -> 0 and submissionCutoff = deadline (AC-04-08)", async () => {
    const { res, id } = await g.createMilestone("create-default");
    expect(res.status).toBe(201);
    expect(res.body.milestone.gracePeriodHours).toBe(0);
    const detail = await g.getMilestone(id, g.cookies.supervisor);
    expect(detail.body.milestone.gracePeriodHours).toBe(0);
    expect(detail.body.milestone.submissionCutoff).toBe(D.toISOString());
  });

  it.each([
    ["negative", -1],
    ["above 72", 73],
    ["non-integer", 1.5],
    ["string", "24"],
    ["null", null],
  ])("TEST-04-09: invalid gracePeriodHours (%s) -> 422 and nothing persisted (AC-04-09, BR-21)", async (label, value) => {
    const { res, name } = await g.createMilestone(`invalid-${label}`, value);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION");
    expect(await g.prisma.milestone.findFirst({ where: { projectId: g.projectId, name } })).toBeNull();
  });

  it("TEST-04-09b: boundary values 0 and 72 are accepted (BR-21)", async () => {
    expect((await g.createMilestone("bound-0", 0)).res.status).toBe(201);
    const max = await g.createMilestone("bound-72", 72);
    expect(max.res.status).toBe(201);
    expect(max.res.body.milestone.gracePeriodHours).toBe(72);
  });
});
