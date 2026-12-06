import { submissionCutoff } from "./rules";
import { ValidationError } from "../errors";

export type MilestoneStatus =
  | "Open"
  | "Submitted"
  | "Awaiting Feedback"
  | "Completed"
  | "Missed";

export const MILESTONE_STATUSES: readonly MilestoneStatus[] = [
  "Open",
  "Submitted",
  "Awaiting Feedback",
  "Completed",
  "Missed",
] as const;

/** F-16 (AC-16-04, AC-16-06): validate optional status query parameter against the exact 5 statuses. */
export function parseBoardStatus(raw?: string): MilestoneStatus | undefined {
  if (raw === undefined || raw === "") {
    return undefined;
  }
  if ((MILESTONE_STATUSES as readonly string[]).includes(raw)) {
    return raw as MilestoneStatus;
  }
  throw new ValidationError(
    `Invalid status filter "${raw}". Expected one of: ${MILESTONE_STATUSES.join(", ")}`
  );
}

/** F-16 (AC-16-02..05): filter board rows using AND semantics across optional projectId, teamId, status. */
export function filterBoardRows<
  T extends { projectId: string; teamId: string; status: MilestoneStatus }
>(
  rows: T[],
  filters: { projectId?: string; teamId?: string; status?: MilestoneStatus }
): T[] {
  return rows.filter((row) => {
    if (filters.projectId && row.projectId !== filters.projectId) return false;
    if (filters.teamId && row.teamId !== filters.teamId) return false;
    if (filters.status && row.status !== filters.status) return false;
    return true;
  });
}

export type StatusCounts = Record<MilestoneStatus, number>;

export interface BoardSummaryProject {
  projectId: string;
  projectName: string;
  teamName: string;
  counts: StatusCounts;
}

export interface BoardSummaryMissedItem {
  projectName: string;
  teamName: string;
  milestoneId: string;
  milestoneName: string;
  deadline: string;
}

export interface BoardSummary {
  totals: StatusCounts;
  byProject: BoardSummaryProject[];
  missed: BoardSummaryMissedItem[];
}

function emptyStatusCounts(): StatusCounts {
  return {
    Open: 0,
    Submitted: 0,
    "Awaiting Feedback": 0,
    Completed: 0,
    Missed: 0,
  };
}

/**
 * F-17 (FR-23, BR-16): aggregate F-16 board rows into totals across all 5 statuses,
 * per-project counts (including assigned projects with 0 milestones), and the list of Missed milestones.
 */
export function summarizeBoardRows(
  projects: Array<{ id: string; name: string; teamName: string }>,
  rows: Array<{
    projectId: string;
    projectName: string;
    teamName: string;
    milestoneId: string;
    milestoneName: string;
    deadline: string;
    status: MilestoneStatus;
  }>
): BoardSummary {
  const totals = emptyStatusCounts();
  const projectMap = new Map<string, BoardSummaryProject>();

  for (const p of projects) {
    projectMap.set(p.id, {
      projectId: p.id,
      projectName: p.name,
      teamName: p.teamName,
      counts: emptyStatusCounts(),
    });
  }

  const missed: BoardSummaryMissedItem[] = [];

  for (const r of rows) {
    totals[r.status] += 1;

    let entry = projectMap.get(r.projectId);
    if (!entry) {
      entry = {
        projectId: r.projectId,
        projectName: r.projectName,
        teamName: r.teamName,
        counts: emptyStatusCounts(),
      };
      projectMap.set(r.projectId, entry);
    }
    entry.counts[r.status] += 1;

    if (r.status === "Missed") {
      missed.push({
        projectName: r.projectName,
        teamName: r.teamName,
        milestoneId: r.milestoneId,
        milestoneName: r.milestoneName,
        deadline: r.deadline,
      });
    }
  }

  missed.sort(
    (a, b) =>
      new Date(a.deadline).getTime() - new Date(b.deadline).getTime() ||
      a.projectName.localeCompare(b.projectName)
  );

  return {
    totals,
    byProject: Array.from(projectMap.values()),
    missed,
  };
}

export interface StatusDerivationInput {
  hasSubmission: boolean;
  hasFeedback: boolean;
  deadline: Date | string;
  /** CR-01 / BR-21: whole hours added to the deadline; omitted or 0 = the original deadline rule. */
  gracePeriodHours?: number;
}

/**
 * Pure function to derive Milestone status based on submission, feedback, and current time.
 * Enforces BR-16 and BR-19.
 */
export function deriveStatus(
  input: StatusDerivationInput,
  now: Date
): MilestoneStatus {
  // BR-16 (revised by CR-01): "past" means the submission cutoff (deadline + grace) has been reached.
  const cutoff = submissionCutoff(input.deadline, input.gracePeriodHours ?? 0);
  const isPast = now.getTime() >= cutoff.getTime();

  if (input.hasFeedback) {
    return "Completed";
  }

  if (input.hasSubmission) {
    if (isPast) {
      return "Awaiting Feedback";
    }
    return "Submitted";
  }

  if (isPast) {
    return "Missed";
  }

  return "Open";
}

