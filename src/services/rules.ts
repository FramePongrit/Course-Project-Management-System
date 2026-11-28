/**
 * Business Rules validator functions with injectable clock
 */

/**
 * BR-03: A Milestone's deadline must be strictly in the future at creation.
 */
export function isFutureDeadline(deadline: Date | string, now: Date): boolean {
  const d = new Date(deadline);
  return d.getTime() > now.getTime();
}

/** BR-21 (CR-01): a Milestone's grace period is a whole number of hours between 0 and 72. */
export const GRACE_PERIOD_MAX_HOURS = 72;

/**
 * BR-21 (CR-01): submission cutoff = deadline + grace period (whole hours; integer arithmetic on
 * milliseconds, no floating point). With a grace period of 0 the cutoff is the deadline itself.
 */
export function submissionCutoff(deadline: Date | string, graceHours = 0): Date {
  return new Date(new Date(deadline).getTime() + graceHours * 3_600_000);
}

/**
 * BR-22 (CR-01): a Submission is Late when its most recent save is at or after the Milestone deadline
 * (not the cutoff). Derived on every read; never stored and never client input.
 */
export function isLateSave(deadline: Date | string, lastUpdatedAt: Date | string): boolean {
  return new Date(lastUpdatedAt).getTime() >= new Date(deadline).getTime();
}

/**
 * BR-01 (revised by CR-01): a submission is accepted only while now < submissionCutoff, i.e. strictly before
 * deadline + grace period. Rejected when now >= cutoff. The grace period defaults to 0, which is exactly the
 * original rule (now >= deadline).
 */
export function isBeforeCutoff(deadline: Date | string, now: Date, graceHours = 0): boolean {
  return now.getTime() < submissionCutoff(deadline, graceHours).getTime();
}

/**
 * BR-20: Submission is frozen once Feedback has been recorded.
 */
export function isSubmissionFrozen(hasFeedback: boolean): boolean {
  return hasFeedback;
}


/**
 * FR-17 / BR-18 (F-14): the next SubmissionRevision number is the highest existing number + 1, starting at 1.
 * Callers hold a row lock on the Submission so two saves never compute the same number.
 */
export function nextRevisionNumber(existing: number[]): number {
  return existing.length === 0 ? 1 : Math.max(...existing) + 1;
}
