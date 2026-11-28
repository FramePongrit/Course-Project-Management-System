import { describe, it, expect } from "vitest";
import { submissionCutoff, GRACE_PERIOD_MAX_HOURS } from "../../src/services/rules";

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
});
