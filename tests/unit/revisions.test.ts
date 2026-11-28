import { describe, it, expect } from "vitest";
import * as rules from "../../src/services/rules";

describe("F-14 revision numbering (FR-17, BR-18)", () => {
  it("TEST-14-U1 (Unit): next revision number is max + 1, starting at 1", () => {
    const next = (rules as Record<string, unknown>).nextRevisionNumber as (n: number[]) => number;
    expect(typeof next).toBe("function");
    expect(next([])).toBe(1);
    expect(next([1, 2, 3])).toBe(4);
    expect(next([2, 1])).toBe(3);
  });
});
