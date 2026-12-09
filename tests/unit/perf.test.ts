import { describe, it, expect } from "vitest";
import { percentile, summarizeLatencies } from "../../scripts/perf";

/**
 * F-R3 Performance script unit tests (TEST-R-05 helper math). Issue #85.
 */
describe("F-R3 performance percentile calculation — unit", () => {
  it("computes nearest-rank p50 and p95 accurately on 100 samples", () => {
    const samples = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(samples, 50)).toBe(50);
    expect(percentile(samples, 95)).toBe(95);
    expect(percentile(samples, 100)).toBe(100);
  });

  it("summarizes latencies and flags pass/fail against the 300 ms NFR-05 threshold", () => {
    const fast = summarizeLatencies([10, 20, 30, 40, 50]);
    expect(fast).toEqual({
      count: 5,
      minMs: 10,
      p50Ms: 30,
      p95Ms: 50,
      maxMs: 50,
      pass: true,
    });

    const slow = summarizeLatencies([50, 100, 200, 350, 400]);
    expect(slow.p95Ms).toBe(400);
    expect(slow.pass).toBe(false);
  });
});
