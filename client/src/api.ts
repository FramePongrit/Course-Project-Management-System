import { User, ProjectSummary, Milestone, Submission, Feedback, SubmissionRevision, Invitation, TeamSummary, BoardResponse, BoardSummaryResponse } from "./types";

export class ApiError extends Error {
  code: string;
  statusCode: number;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (res.status === 204) {
    return {} as T;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errorObj = data.error || {};
    throw new ApiError(
      res.status,
      errorObj.code || "UNKNOWN_ERROR",
      errorObj.message || `Request failed with status ${res.status}`
    );
  }

  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<User>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    request<void>("/api/auth/logout", {
      method: "POST",
    }),

  getMe: () => request<User>("/api/me"),

  // Projects & Teams (F-11, F-12)
  getProjects: () => request<{ projects: ProjectSummary[] }>("/api/projects"),

  createProject: (data: { name: string; description?: string; teamName?: string; teamId?: string }) =>
    request<{ project: ProjectSummary }>("/api/projects", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getTeams: () => request<{ teams: TeamSummary[] }>("/api/teams"),

  createTeam: (name: string) =>
    request<{ team: { id: string; name: string; supervisorId: string; createdAt: string } }>("/api/teams", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  // Memberships (F-13)
  removeMembership: (id: string) =>
    request<void>(`/api/memberships/${id}`, {
      method: "DELETE",
    }),

  // Progress Board (F-16)
  getBoard: (filters?: { projectId?: string; teamId?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (filters?.projectId) params.set("projectId", filters.projectId);
    if (filters?.teamId) params.set("teamId", filters.teamId);
    if (filters?.status) params.set("status", filters.status);
    const qs = params.toString();
    return request<BoardResponse>(`/api/board${qs ? `?${qs}` : ""}`);
  },

  // Summary / Report (F-17)
  getBoardSummary: () => request<BoardSummaryResponse>("/api/board/summary"),

  getProject: (id: string) => request<{ project: ProjectSummary }>(`/api/projects/${id}`),

  getProjectProgress: (id: string) =>
    request<{ project: ProjectSummary; milestones: Milestone[] }>(`/api/projects/${id}/progress`),

  createMilestone: (
    projectId: string,
    data: { name: string; description: string; deadline: string; gracePeriodHours?: number }
  ) =>
    request<{ milestone: Milestone }>(`/api/projects/${projectId}/milestones`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Milestones
  getMilestone: (id: string) => request<{ milestone: Milestone }>(`/api/milestones/${id}`),

  // F-15: edit (partial) / delete until the Team's first Submission (BR-08)
  updateMilestone: (
    id: string,
    data: { name?: string; description?: string; deadline?: string; gracePeriodHours?: number }
  ) =>
    request<{ milestone: Milestone }>(`/api/milestones/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteMilestone: (id: string) => request<void>(`/api/milestones/${id}`, { method: "DELETE" }),

  getSubmission: (milestoneId: string) =>
    request<{ submission: Submission | null }>(`/api/milestones/${milestoneId}/submission`),

  submitMilestone: (milestoneId: string, data: { title: string; description: string; link: string }) =>
    request<{ submission: Submission }>(`/api/milestones/${milestoneId}/submission`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  getRevisions: (milestoneId: string) =>
    request<{ revisions: SubmissionRevision[] }>(`/api/milestones/${milestoneId}/revisions`),

  // Invitations (F-09) and activation (F-10)
  getInvitations: (teamId?: string) =>
    request<{ invitations: Invitation[] }>(`/api/invitations${teamId ? `?teamId=${encodeURIComponent(teamId)}` : ""}`),

  createInvitation: (data: { email: string; name: string; teamId: string }) =>
    request<{ invitation: Invitation; activationPath: string }>("/api/invitations", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  revokeInvitation: (id: string) =>
    request<{ invitation: Invitation }>(`/api/invitations/${id}`, { method: "DELETE" }),

  activate: (token: string, password: string) =>
    request<{ user: User; teamId: string }>("/api/activate", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),

  getFeedback: (milestoneId: string) =>
    request<{ feedback: Feedback | null }>(`/api/milestones/${milestoneId}/feedback`),

  recordFeedback: (milestoneId: string, text: string) =>
    request<{ feedback: Feedback }>(`/api/milestones/${milestoneId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
};

