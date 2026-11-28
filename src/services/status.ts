import { submissionCutoff } from "./rules";

export type MilestoneStatus =
  | "Open"
  | "Submitted"
  | "Awaiting Feedback"
  | "Completed"
  | "Missed";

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

