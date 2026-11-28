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

