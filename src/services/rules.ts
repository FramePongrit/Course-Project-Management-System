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
 * BR-01: Submission cutoff - rejected when current time >= Milestone deadline.
 */
export function isBeforeCutoff(deadline: Date | string, now: Date): boolean {
  const d = new Date(deadline);
  return now.getTime() < d.getTime();
}

/**
 * BR-20: Submission is frozen once Feedback has been recorded.
 */
export function isSubmissionFrozen(hasFeedback: boolean): boolean {
  return hasFeedback;
}

