import { describe, it, expect, beforeAll } from "vitest";
import { graceEnv, at, HOUR } from "../helpers/grace";

/** CR-01 slice S4 (#51): the derived `late` flag (BR-22) on every endpoint that serializes a Submission. */
describe("CR-01 S4 — Late flag (BR-22)", () => {
  const g = graceEnv();
  beforeAll(g.init);

  it("TEST-05-12: D-1ms is on time, the overwrite at D (inside grace) is Late; first submit inside grace is Late; all four endpoints agree (AC-05-11, AC-05-12)", async () => {
    const { id } = await g.createMilestone("late-flag", 24);

    g.clock.setTime(at(-1));
    const early = await g.put(id, g.cookies.alice, "early");
    expect(early.status).toBe(200);
    expect(early.body.submission.late).toBe(false);
    const firstAt = early.body.submission.firstSubmittedAt;

    g.clock.setTime(at(0)); // exactly the deadline
    const overwrite = await g.put(id, g.cookies.bob, "overwrite");
    expect(overwrite.status).toBe(200);
    expect(overwrite.body.submission.late).toBe(true);
    expect(overwrite.body.submission.firstSubmittedAt).toBe(firstAt); // audit unchanged (NFR-10)
    expect(overwrite.body.submission.lastUpdatedById).not.toBe(early.body.submission.lastUpdatedById);

    // the same derived flag on every read path
    expect((await g.getSubmission(id)).body.submission.late).toBe(true);
    expect((await g.getMilestone(id)).body.milestone.submission.late).toBe(true);
    const inProgress = (await g.getProgress()).body.milestones.find((m: { id: string }) => m.id === id);
    expect(inProgress.submission.late).toBe(true);

    // a first submit inside the grace window (separate milestone)
    const second = await g.createMilestone("first-in-grace", 24);
    g.clock.setTime(at(HOUR));
    const first = await g.put(second.id, g.cookies.alice, "first");
    expect(first.status).toBe(200);
    expect(first.body.submission.late).toBe(true);
  });
});
