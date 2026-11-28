import { describe, it, expect } from "vitest";
import { submissionCutoff, isBeforeCutoff, isLateSave, GRACE_PERIOD_MAX_HOURS } from "../../src/services/rules";

describe("CR-01 grace-period domain rules (BR-21) — unit", () => {
  const deadline = "2026-12-02T00:00:00.000Z";

  it("submissionCutoff equals the deadline when the grace period is 0 or omitted", () => {
    expect(submissionCutoff(deadline).toISOString()).toBe(deadline);
    expect(submissionCutoff(deadline, 0).toISOString()).toBe(deadline);
  });

  it("submissionCutoff adds whole hours in UTC milliseconds", () => {
    expect(submissionCutoff(deadline, 1).toISOString()).toBe("2026-12-02T01:00:00.000Z");
    expect(submissionCutoff(deadline, 24).toISOString()).toBe("2026-12-03T00:00:00.000Z");
    expect(submissionCutoff(new Date(deadline), GRACE_PERIOD_MAX_HOURS).toISOString()).toBe("2026-12-05T00:00:00.000Z");
  });

  it("isBeforeCutoff (BR-01 revised): accepted until the cutoff, rejected at the cutoff exactly", () => {
    const cutoff = submissionCutoff(deadline, 24).getTime();
    expect(isBeforeCutoff(deadline, new Date(cutoff - 1), 24)).toBe(true);
    expect(isBeforeCutoff(deadline, new Date(cutoff), 24)).toBe(false);
    expect(isBeforeCutoff(deadline, new Date(cutoff + 1), 24)).toBe(false);
  });

  it("isBeforeCutoff with grace 0 or omitted is exactly the original deadline rule (regression)", () => {
    const d = new Date(deadline).getTime();
    for (const grace of [undefined, 0]) {
      expect(isBeforeCutoff(deadline, new Date(d - 1), grace)).toBe(true);
      expect(isBeforeCutoff(deadline, new Date(d), grace)).toBe(false);
    }
  });

  it("isLateSave (BR-22): late exactly from the deadline, measured against the deadline and not the cutoff", () => {
    const d = new Date(deadline).getTime();
    expect(isLateSave(deadline, new Date(d - 1))).toBe(false);
    expect(isLateSave(deadline, new Date(d))).toBe(true);
    expect(isLateSave(deadline, new Date(d + 23 * 3_600_000))).toBe(true);
  });
});
