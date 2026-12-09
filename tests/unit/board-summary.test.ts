import { describe, it, expect } from "vitest";
import * as statusService from "../../src/services/status";

/**
 * F-17 Supervisor Summary / Report — Unit tests (TEST-17-U1, TEST-17-U2). Issue #81.
 * Verifies pure aggregation from F-16 board rows: totals (all 5 statuses with zeros),
 * byProject counts (including projects with zero milestones), and missed list.
 */
describe("F-17 board summary aggregation — unit", () => {
  type SummaryFn = (
    projects: Array<{ id: string; name: string; teamName: string }>,
    rows: Array<{
      projectId: string;
      projectName: string;
      teamName: string;
      milestoneId: string;
      milestoneName: string;
      deadline: string;
      status: statusService.MilestoneStatus;
    }>
  ) => {
    totals: Record<statusService.MilestoneStatus, number>;
    byProject: Array<{
      projectId: string;
      projectName: string;
      teamName: string;
      counts: Record<statusService.MilestoneStatus, number>;
    }>;
    missed: Array<{
      projectName: string;
      teamName: string;
      milestoneId: string;
      milestoneName: string;
      deadline: string;
    }>;
  };

  it("TEST-17-U1: summarizeBoardRows aggregates totals, byProject (incl. 0-milestone project), and missed list", () => {
    const summarize = (statusService as Record<string, unknown>).summarizeBoardRows as SummaryFn;
    expect(typeof summarize).toBe("function");

    const projects = [
      { id: "p1", name: "Alpha", teamName: "Team A" },
      { id: "p2", name: "Beta", teamName: "Team B" },
      { id: "p3", name: "Gamma", teamName: "Team C" },
    ];
    const rows = [
      {
        projectId: "p1",
        projectName: "Alpha",
        teamName: "Team A",
        milestoneId: "m1",
        milestoneName: "M1",
        deadline: "2026-12-10T00:00:00.000Z",
        status: "Open" as const,
      },
      {
        projectId: "p1",
        projectName: "Alpha",
        teamName: "Team A",
        milestoneId: "m2",
        milestoneName: "M2",
        deadline: "2026-11-20T00:00:00.000Z",
        status: "Missed" as const,
      },
      {
        projectId: "p2",
        projectName: "Beta",
        teamName: "Team B",
        milestoneId: "m3",
        milestoneName: "M3",
        deadline: "2026-11-18T00:00:00.000Z",
        status: "Missed" as const,
      },
      {
        projectId: "p2",
        projectName: "Beta",
        teamName: "Team B",
        milestoneId: "m4",
        milestoneName: "M4",
        deadline: "2026-12-12T00:00:00.000Z",
        status: "Completed" as const,
      },
    ];

    const summary = summarize(projects, rows);

    expect(summary.totals).toEqual({
      Open: 1,
      Submitted: 0,
      "Awaiting Feedback": 0,
      Completed: 1,
      Missed: 2,
    });

    expect(summary.byProject).toEqual([
      {
        projectId: "p1",
        projectName: "Alpha",
        teamName: "Team A",
        counts: { Open: 1, Submitted: 0, "Awaiting Feedback": 0, Completed: 0, Missed: 1 },
      },
      {
        projectId: "p2",
        projectName: "Beta",
        teamName: "Team B",
        counts: { Open: 0, Submitted: 0, "Awaiting Feedback": 0, Completed: 1, Missed: 1 },
      },
      {
        projectId: "p3",
        projectName: "Gamma",
        teamName: "Team C",
        counts: { Open: 0, Submitted: 0, "Awaiting Feedback": 0, Completed: 0, Missed: 0 },
      },
    ]);

    expect(summary.missed).toEqual([
      {
        projectName: "Beta",
        teamName: "Team B",
        milestoneId: "m3",
        milestoneName: "M3",
        deadline: "2026-11-18T00:00:00.000Z",
      },
      {
        projectName: "Alpha",
        teamName: "Team A",
        milestoneId: "m2",
        milestoneName: "M2",
        deadline: "2026-11-20T00:00:00.000Z",
      },
    ]);
  });

  it("TEST-17-U2: summarizeBoardRows returns all zeros and empty lists when there are no projects", () => {
    const summarize = (statusService as Record<string, unknown>).summarizeBoardRows as SummaryFn;
    expect(typeof summarize).toBe("function");

    const summary = summarize([], []);
    expect(summary.totals).toEqual({
      Open: 0,
      Submitted: 0,
      "Awaiting Feedback": 0,
      Completed: 0,
      Missed: 0,
    });
    expect(summary.byProject).toEqual([]);
    expect(summary.missed).toEqual([]);
  });
});
