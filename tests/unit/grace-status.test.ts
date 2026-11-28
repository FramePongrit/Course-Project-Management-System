import { describe, it, expect } from "vitest";
import { deriveStatus } from "../../src/services/status";

describe("CR-01 status derivation with a grace period (BR-05, BR-16 revised) — unit", () => {
  const deadline = "2026-12-02T00:00:00.000Z";
  const d = new Date(deadline).getTime();
  const HOUR = 3_600_000;
  const at = (ms: number) => new Date(d + ms);

  it("no submission: Open until the cutoff, Missed from the cutoff", () => {
    const input = { hasSubmission: false, hasFeedback: false, deadline, gracePeriodHours: 24 };
    expect(deriveStatus(input, at(0))).toBe("Open");
    expect(deriveStatus(input, at(24 * HOUR - 1))).toBe("Open");
    expect(deriveStatus(input, at(24 * HOUR))).toBe("Missed");
  });

  it("submission, no feedback: Submitted until the cutoff, Awaiting Feedback from the cutoff", () => {
    const input = { hasSubmission: true, hasFeedback: false, deadline, gracePeriodHours: 24 };
    expect(deriveStatus(input, at(0))).toBe("Submitted");
    expect(deriveStatus(input, at(24 * HOUR - 1))).toBe("Submitted");
    expect(deriveStatus(input, at(24 * HOUR))).toBe("Awaiting Feedback");
  });

  it("feedback is Completed at any time, also inside the grace window", () => {
    const input = { hasSubmission: true, hasFeedback: true, deadline, gracePeriodHours: 24 };
    expect(deriveStatus(input, at(HOUR))).toBe("Completed");
  });

  it("grace 0 or omitted is exactly the original deadline rule (regression)", () => {
    for (const gracePeriodHours of [undefined, 0]) {
      const none = { hasSubmission: false, hasFeedback: false, deadline, gracePeriodHours };
      expect(deriveStatus(none, at(-1))).toBe("Open");
      expect(deriveStatus(none, at(0))).toBe("Missed");
    }
  });
});
