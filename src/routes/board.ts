import { Router, Request, Response, NextFunction } from "express";
import { PrismaClient, Role } from "@prisma/client";
import { Clock } from "../lib/clock";
import { ForbiddenError, NotFoundError } from "../errors";
import {
  deriveStatus,
  filterBoardRows,
  MILESTONE_STATUSES,
  parseBoardStatus,
  summarizeBoardRows,
} from "../services/status";
import { isLateSave, submissionCutoff } from "../services/rules";

/** F-16 Supervisor Progress Board (FR-22) & F-17 Summary/Report (FR-23). Mounted behind requireAuth. */
export function createBoardRouter(prisma: PrismaClient, clock: Clock) {
  const router = Router();

  /** Shared F-16/F-17 loader: loads caller's assigned Projects + builds derived board rows using the same clock. */
  async function loadSupervisorBoardData(supervisorId: string) {
    const ownProjects = await prisma.project.findMany({
      where: { team: { supervisorId } },
      orderBy: { name: "asc" },
      include: {
        team: { select: { id: true, name: true } },
        milestones: {
          include: {
            submissions: true,
            feedbacks: true,
          },
        },
      },
    });

    const now = clock.now();
    const allRows = ownProjects.flatMap((p) =>
      p.milestones.map((m) => {
        const submission = m.submissions.find((s) => s.teamId === p.teamId) || null;
        const feedback = m.feedbacks.find((f) => f.teamId === p.teamId) || null;
        const status = deriveStatus(
          {
            hasSubmission: !!submission,
            hasFeedback: !!feedback,
            deadline: m.deadline,
            gracePeriodHours: m.gracePeriodHours,
          },
          now
        );

        return {
          projectId: p.id,
          projectName: p.name,
          teamId: p.team.id,
          teamName: p.team.name,
          milestoneId: m.id,
          milestoneName: m.name,
          deadline: m.deadline.toISOString(),
          gracePeriodHours: m.gracePeriodHours,
          submissionCutoff: submissionCutoff(m.deadline, m.gracePeriodHours).toISOString(),
          status,
          late: submission ? isLateSave(m.deadline, submission.lastUpdatedAt) : null,
        };
      })
    );

    return { ownProjects, allRows };
  }

  // GET /api/board/summary — F-17 Supervisor Summary / Report (FR-23, BR-16, BR-17)
  router.get("/summary", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can view the progress summary");
      }

      const { ownProjects, allRows } = await loadSupervisorBoardData(user.id);
      const summary = summarizeBoardRows(
        ownProjects.map((p) => ({ id: p.id, name: p.name, teamName: p.team.name })),
        allRows
      );

      return res.status(200).json(summary);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/board?projectId=&teamId=&status=
  router.get("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      if (user.role !== Role.SUPERVISOR) {
        throw new ForbiddenError("Only supervisors can view the progress board");
      }

      const rawProjectId =
        typeof req.query.projectId === "string" && req.query.projectId.trim() !== ""
          ? req.query.projectId.trim()
          : undefined;
      const rawTeamId =
        typeof req.query.teamId === "string" && req.query.teamId.trim() !== ""
          ? req.query.teamId.trim()
          : undefined;
      const rawStatus = typeof req.query.status === "string" ? req.query.status : undefined;

      // Validate status query param first (AC-16-06 -> 422 VALIDATION)
      const statusFilter = parseBoardStatus(rawStatus);

      // Load caller's own Teams and Projects for both filter ownership checks and UI options (BR-17)
      const [ownTeams, { ownProjects, allRows }] = await Promise.all([
        prisma.team.findMany({
          where: { supervisorId: user.id },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        }),
        loadSupervisorBoardData(user.id),
      ]);

      // Ownership validation on filter IDs (AC-16-07 -> 404, no disclosure)
      if (rawProjectId && !ownProjects.some((p) => p.id === rawProjectId)) {
        throw new NotFoundError("Project not found");
      }
      if (rawTeamId && !ownTeams.some((t) => t.id === rawTeamId)) {
        throw new NotFoundError("Team not found");
      }

      const rows = filterBoardRows(allRows, {
        projectId: rawProjectId,
        teamId: rawTeamId,
        status: statusFilter,
      }).sort(
        (a, b) =>
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime() ||
          a.projectName.localeCompare(b.projectName)
      );

      return res.status(200).json({
        rows,
        options: {
          projects: ownProjects.map((p) => ({ id: p.id, name: p.name })),
          teams: ownTeams,
          statuses: [...MILESTONE_STATUSES],
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
