export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHENTICATED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(404, "NOT_FOUND", message);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed") {
    super(422, "VALIDATION", message);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict") {
    super(409, "CONFLICT", message);
  }
}

export class CutoffPassedError extends AppError {
  constructor(message = "Submission cutoff has passed") {
    super(422, "CUTOFF_PASSED", message);
  }
}

export class NoSubmissionError extends AppError {
  constructor(message = "Feedback cannot be recorded without a submission") {
    super(422, "NO_SUBMISSION", message);
  }
}

export class FeedbackRecordedError extends AppError {
  constructor(message = "Submission cannot be modified after feedback has been recorded") {
    super(409, "FEEDBACK_RECORDED", message);
  }
}


// Sprint 2 (F-09 / F-10 / F-13) error codes — docs/sprints/sprint-2/README.md
export class EmailDomainError extends AppError {
  constructor(message = "Email must be under the university domain") {
    super(422, "EMAIL_DOMAIN", message);
  }
}

export class AlreadyInTeamError extends AppError {
  constructor(message = "This student already belongs to a team") {
    super(409, "ALREADY_IN_TEAM", message);
  }
}

export class AccountExistsError extends AppError {
  constructor(message = "An account with this email already exists") {
    super(409, "ACCOUNT_EXISTS", message);
  }
}

export class InvitationInvalidError extends AppError {
  constructor(message = "This activation link is invalid or has expired") {
    super(422, "INVITATION_INVALID", message);
  }
}

export class InvitationNotPendingError extends AppError {
  constructor(message = "Only a pending invitation can be revoked") {
    super(409, "INVITATION_NOT_PENDING", message);
  }
}

export class MembershipLockedError extends AppError {
  constructor(message = "Team membership is locked because the team has already submitted") {
    super(409, "MEMBERSHIP_LOCKED", message);
  }
}

// Sprint 3 (F-15) — BR-08: a Milestone is locked once the Team has submitted for it.
export class MilestoneLockedError extends AppError {
  constructor(message = "This milestone is locked because the team has already submitted") {
    super(409, "MILESTONE_LOCKED", message);
  }
}
