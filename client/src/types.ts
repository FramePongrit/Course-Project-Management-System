export type Role = "STUDENT" | "SUPERVISOR";
export type UserStatus = "ACTIVE" | "INVITED";
export type MilestoneStatus = "Open" | "Submitted" | "Awaiting Feedback" | "Completed" | "Missed";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  studentId?: string | null;
  teamId?: string;
  projectId?: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  teamId: string;
  teamName: string;
}

export interface Submission {
  id: string;
  milestoneId: string;
  teamId: string;
  title: string;
  description: string;
  link: string;
  firstSubmittedById?: string;
  firstSubmittedAt: string;
  lastUpdatedById?: string;
  lastUpdatedAt: string;
  late: boolean;
  /** F-14: number of the current revision (null for a legacy row without revisions). */
  currentRevisionNumber?: number | null;
}

/** F-14 (FR-17): immutable numbered snapshot of one accepted save. */
export interface SubmissionRevision {
  id: string;
  revisionNumber: number;
  title: string;
  description: string;
  link: string;
  authoredById: string;
  authoredByName: string;
  authoredAt: string;
  late: boolean;
  current: boolean;
}

export interface Feedback {
  id: string;
  milestoneId: string;
  teamId: string;
  submissionId: string;
  text: string;
  recordedById?: string;
  recordedAt: string;
  /** F-14 / BR-18: the revision that was current when the Feedback was recorded. */
  revisionNumber?: number | null;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  description: string;
  deadline: string;
  gracePeriodHours: number;
  submissionCutoff: string;
  status: MilestoneStatus;
  submission?: Submission | null;
  feedback?: Feedback | null;
}

/** F-09: Invitation as returned by the API (never includes the token). */
export interface Invitation {
  id: string;
  email: string;
  name: string;
  teamId: string;
  teamName: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
}

/** F-11: Team member row returned by GET /api/teams. */
export interface TeamMember {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  studentId: string | null;
}

/** F-11: Team item returned by GET /api/teams. */
export interface TeamSummary {
  id: string;
  name: string;
  createdAt: string;
  locked: boolean;
  project: { id: string; name: string } | null;
  members: TeamMember[];
}

/** F-16: Row returned by GET /api/board (contract v0.2 includes gracePeriodHours). */
export interface BoardRow {
  projectId: string;
  projectName: string;
  teamId: string;
  teamName: string;
  milestoneId: string;
  milestoneName: string;
  deadline: string;
  gracePeriodHours: number;
  submissionCutoff: string;
  status: MilestoneStatus;
  late: boolean | null;
}

export interface BoardOptions {
  projects: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
  statuses: MilestoneStatus[];
}

export interface BoardResponse {
  rows: BoardRow[];
  options: BoardOptions;
}

/** F-17: Supervisor Summary / Report returned by GET /api/board/summary. */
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

export interface BoardSummaryResponse {
  totals: StatusCounts;
  byProject: BoardSummaryProject[];
  missed: BoardSummaryMissedItem[];
}

export interface ProjectDetail extends ProjectSummary {
  milestones: Milestone[];
}

