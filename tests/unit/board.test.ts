import { describe, it, expect } from "vitest";
import * as statusService from "../../src/services/status";

/**
 * F-16 Supervisor Progress Board — Unit tests (TEST-16-U1, AC-16-04, AC-16-06). Issue #67.
 */
describe("F-16 board status parsing & row filtering — unit", () => {
  it("TEST-16-U1: parseBoardStatus accepts exact 5 statuses, undefined/empty -> undefined, invalid -> throws ValidationError", () => {
    const parse = (statusService as Record<string, unknown>).parseBoardStatus as (
      raw?: string
    ) => string | undefined;
    expect(typeof parse).toBe("function");

    expect(parse(undefined)).toBeUndefined();
    expect(parse("")).toBeUndefined();
    for (const valid of ["Open", "Submitted", "Awaiting Feedback", "Completed", "Missed"]) {
      expect(parse(valid)).toBe(valid);
    }

    expect(() => parse("Late")).toThrow();
    expect(() => parse("missed")).toThrow();
    expect(() => parse("OPEN")).toThrow();
  });

  it("TEST-16-U1b: filterBoardRows combines projectId, teamId and status with AND", () => {
    const filter = (statusService as Record<string, unknown>).filterBoardRows as (
      rows: Array<{ projectId: string; teamId: string; status: string }>,
      filters: { projectId?: string; teamId?: string; status?: string }
    ) => Array<{ projectId: string; teamId: string; status: string }>;
    expect(typeof filter).toBe("function");

    const rows = [
      { projectId: "p1", teamId: "t1", status: "Open" },
      { projectId: "p1", teamId: "t1", status: "Missed" },
      { projectId: "p2", teamId: "t2", status: "Missed" },
    ];
    expect(filter(rows, {})).toHaveLength(3);
    expect(filter(rows, { projectId: "p1" })).toHaveLength(2);
    expect(filter(rows, { teamId: "t2" })).toHaveLength(1);
    expect(filter(rows, { status: "Missed" })).toHaveLength(2);
    expect(filter(rows, { projectId: "p1", status: "Missed" })).toEqual([rows[1]]);
    expect(filter(rows, { projectId: "p2", status: "Completed" })).toEqual([]);
  });
});
