import { describe, it, expect, beforeAll } from "vitest";
import { graceEnv, at, HOUR } from "../helpers/grace";

/** CR-01 slice S3 (#51): Missed / Awaiting Feedback are measured against the cutoff (BR-05, BR-16 revised). */
describe("CR-01 S3 — status derived from the submission cutoff (BR-05, BR-16)", () => {
  const g = graceEnv();
  beforeAll(g.init);

  it("TEST-07-08: no submission - Open during the grace window, Missed from the cutoff (AC-07-08)", async () => {
    const { id } = await g.createMilestone("status-none", 24);
    const statusAt = async (t: Date) => {
      g.clock.setTime(t);
      return (await g.getMilestone(id)).body.milestone.status;
    };
    expect(await statusAt(at(-1))).toBe("Open");
    expect(await statusAt(at(0))).toBe("Open");
    expect(await statusAt(at(24 * HOUR - 1))).toBe("Open");
    expect(await statusAt(at(24 * HOUR))).toBe("Missed");
  });

  it("TEST-07-09: with a submission saved before D - Submitted during the grace window, Awaiting Feedback from the cutoff (AC-07-09)", async () => {
    // The submission is stored directly so that this test does not depend on slice S2 (the PUT rule).
    const { id } = await g.createMilestone("status-sub", 24);
    const alice = await g.prisma.user.findFirst({ where: { email: "alice@student.university.ac.th" } });
    const m = await g.prisma.milestone.findUnique({ where: { id }, include: { project: true } });
    await g.prisma.submission.create({
      data: {
        milestoneId: id,
        teamId: m!.project.teamId,
        title: "pre-seeded",
        description: "",
        link: "https://example.com/s",
        firstSubmittedById: alice!.id,
        firstSubmittedAt: at(-HOUR),
        lastUpdatedById: alice!.id,
        lastUpdatedAt: at(-HOUR),
      },
    });
    const statusAt = async (t: Date) => {
      g.clock.setTime(t);
      return (await g.getMilestone(id)).body.milestone.status;
    };
    expect(await statusAt(at(0))).toBe("Submitted");
    expect(await statusAt(at(24 * HOUR - 1))).toBe("Submitted");
    expect(await statusAt(at(24 * HOUR))).toBe("Awaiting Feedback");
  });
});
